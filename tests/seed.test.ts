// Testes dos dados de teste (seed). Só rodam se existir um Postgres local carregado (.env).
// Ao final, o banco volta ao estado em que estava (com ou sem dados de teste).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { app } from '../server/app.js';
import { obterPool, fecharPool } from '../server/db.js';
import { gerarTeste, limparTeste } from '../scripts/lib/teste.js';

// Só usa banco de LOCALHOST: estes testes apagam e recriam dados, e nunca devem rodar contra o Neon.
const urlEnv = existsSync('.env') ? readFileSync('.env', 'utf8').match(/^DATABASE_URL=(.+)$/m)?.[1] : undefined;
const urlLocal = urlEnv && /@(localhost|127\.0\.0\.1)[:/]/.test(urlEnv) ? urlEnv : undefined;
const TABELAS = ['municipios', 'tipos_unidade', 'bairros', 'unidades', 'cargas', 'contagens_carga'];

async function emTransacao<T>(fn: (c: import('pg').PoolClient) => Promise<T>): Promise<T> {
  const c = await obterPool().connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
const semear = () => emTransacao(async (c) => (await limparTeste(c), gerarTeste(c)));
const limpar = () => emTransacao(limparTeste);

async function contar(): Promise<Record<string, { teste: number; real: number }>> {
  const r: Record<string, { teste: number; real: number }> = {};
  for (const t of TABELAS) {
    const { rows } = await obterPool().query(
      `select count(*) filter (where is_teste)::int as teste, count(*) filter (where not is_teste)::int as real from ${t}`,
    );
    r[t] = rows[0];
  }
  return r;
}
// "Impressão digital" do conteúdo gerado: se qualquer valor mudar entre duas execuções, o hash muda.
async function impressaoDigital(): Promise<string> {
  const { rows } = await obterPool().query(
    `select md5(
       (select string_agg(cnes || nome || coalesce(lat::text, '-') || tipo_id, ',' order by cnes) from unidades where is_teste) ||
       (select string_agg(m.nome || c.categoria || k.arquivo_modificado_em::text || c.quantidade, ','
                          order by m.id, c.categoria, k.arquivo_modificado_em)
        from contagens_carga c join municipios m on m.id = c.municipio_id join cargas k on k.id = c.carga_id
        where c.is_teste)
     ) as h`,
  );
  return rows[0].h;
}

describe.skipIf(!urlLocal)('seed de dados de teste', () => {
  let tinhaTeste = false;
  let antes: Awaited<ReturnType<typeof contar>>;

  beforeAll(async () => {
    process.env.DATABASE_URL = urlLocal;
    antes = await contar();
    // Os testes conferem que os dados reais não mudam: precisam de um banco com a carga real feita.
    if (antes.municipios.real !== 92) throw new Error('Rode antes db:migrar, carga:ibge e carga:cnes no banco local');
    tinhaTeste = antes.unidades.teste > 0;
  });
  afterAll(async () => {
    if (tinhaTeste) await semear();
    else await limpar();
    await fecharPool();
    delete process.env.DATABASE_URL;
  });

  it('rodar duas vezes gera exatamente os mesmos dados (idempotente)', async () => {
    const primeira = await semear();
    const contagem1 = await contar();
    const digital1 = await impressaoDigital();
    const segunda = await semear();
    expect(segunda).toEqual(primeira);
    expect(await contar()).toEqual(contagem1);
    expect(await impressaoDigital()).toBe(digital1);
  });

  it('gera volume útil em todas as tabelas e não toca nos dados reais', async () => {
    const geradas = await semear();
    expect(geradas.municipios).toBeGreaterThanOrEqual(20);
    expect(geradas.unidades).toBeGreaterThanOrEqual(50);
    expect(geradas.bairros).toBeGreaterThanOrEqual(20);
    expect(geradas.cargas).toBe(12); // 12 meses com dados
    const depois = await contar();
    for (const t of TABELAS) {
      expect(depois[t].teste).toBeGreaterThan(0);
      expect(depois[t].real).toBe(antes[t].real);
    }
  });

  it('inclui os casos de borda pedidos no enunciado', async () => {
    await semear();
    const q = (sql: string) => obterPool().query(sql).then((r) => r.rows);
    const [vazio] = await q(`select count(u.id)::int n from municipios m left join unidades u on u.municipio_id = m.id
                             where m.nome = 'Município Teste Sem Unidades' group by m.id`);
    expect(vazio.n).toBe(0);
    const [alto] = await q(`select m.populacao, count(u.id)::int n from municipios m join unidades u on u.municipio_id = m.id
                            where m.nome = 'Município Teste Lotado' group by m.id`);
    expect(alto.n * 10000 / alto.populacao).toBeGreaterThan(100); // muito acima do real (poucas por 10 mil)
    expect(await q(`select 1 from municipios where is_teste and populacao is null`)).toHaveLength(1);
    expect((await q(`select 1 from unidades where is_teste and not tem_localizacao`)).length).toBeGreaterThan(0);
    expect((await q(`select 1 from unidades where is_teste and bairro_id is null`)).length).toBeGreaterThan(0);
    expect(await q(`select 1 from unidades where is_teste and telefone is not null`)).toHaveLength(0);
    expect(await q(`select 1 from cargas where is_teste and to_char(arquivo_modificado_em, 'YYYY-MM') = '2026-05'`)).toHaveLength(0);
  });

  it('a API esconde o teste por padrão e mostra com ?teste=1, avisando', async () => {
    await semear();
    const padrao = await request(app).get('/api/municipios?q=teste');
    expect(padrao.body.dados).toHaveLength(0);
    expect(padrao.body.contem_dados_teste).toBe(false);
    const comTeste = await request(app).get('/api/municipios?q=teste&teste=1');
    expect(comTeste.body.dados).toHaveLength(20);
    expect(comTeste.body.contem_dados_teste).toBe(true);
    expect(comTeste.body.fonte_teste.nome).toMatch(/Dados de teste, não são reais/);
    expect(padrao.body.fonte_teste).toBeUndefined();
    const todos = await request(app).get('/api/municipios');
    expect(todos.body.dados).toHaveLength(92);
  });

  it('códigos CNES de teste nunca coincidem com os reais (que são só números)', async () => {
    await semear();
    const { rows } = await obterPool().query(`select count(*)::int n from unidades where is_teste and cnes ~ '^[0-9]+$'`);
    expect(rows[0].n).toBe(0);
  });

  it('limpar apaga só o teste e mantém os dados reais', async () => {
    await semear();
    await limpar();
    const depois = await contar();
    for (const t of TABELAS) {
      expect(depois[t].teste).toBe(0);
      expect(depois[t].real).toBe(antes[t].real);
    }
  });
});
