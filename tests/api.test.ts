// Testes da API com supertest: chamam o app Express direto, sem subir servidor.
// O bloco "offline" roda sempre; o bloco "online" só roda se existir um Postgres local carregado (.env).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { app } from '../server/app.js';
import { fecharPool } from '../server/db.js';

// Só usa banco de LOCALHOST: estes testes apagam e recriam dados, e nunca devem rodar contra o Neon.
const urlEnv = existsSync('.env') ? readFileSync('.env', 'utf8').match(/^DATABASE_URL=(.+)$/m)?.[1] : undefined;
const urlLocal = urlEnv && /@(localhost|127\.0\.0\.1)[:/]/.test(urlEnv) ? urlEnv : undefined;

describe('API sem banco (plano B)', () => {
  beforeAll(() => {
    delete process.env.DATABASE_URL;
  });

  it('GET /api/saude responde ok e avisa que o banco não está configurado', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
    expect(r.body.banco).toBe('nao_configurado');
  });

  it('GET /api/municipios usa a amostra real e marca modo offline', async () => {
    const r = await request(app).get('/api/municipios');
    expect(r.body.modo).toBe('offline');
    expect(r.body.dados).toHaveLength(92);
    expect(r.body.fonte.atualizado_em).toBe('2026-11-18');
  });

  it('busca sem acento encontra o município com acento', async () => {
    const r = await request(app).get('/api/municipios?q=niteroi');
    expect(r.body.dados[0].nome).toBe('Niterói');
  });

  it('GET /api/resumo e /api/panorama usam as amostras reais (plano B)', async () => {
    const resumo = await request(app).get('/api/resumo');
    expect(resumo.body.modo).toBe('offline');
    expect(resumo.body.total).toBeGreaterThan(4000);
    expect(resumo.body.fonte.atualizado_em).toBe('2026-11-18');
    const panorama = await request(app).get('/api/panorama');
    expect(panorama.body.modo).toBe('offline');
    expect(panorama.body.municipios).toHaveLength(92);
    expect(panorama.body.pontos.length).toBeGreaterThan(4000);
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const r = await request(app).get('/api/nao-existe');
    expect(r.status).toBe(404);
    expect(r.body.erro).toBeDefined();
  });
});

describe.skipIf(!urlLocal)('API com banco local', () => {
  beforeAll(() => {
    process.env.DATABASE_URL = urlLocal;
  });
  afterAll(async () => {
    await fecharPool();
    delete process.env.DATABASE_URL;
  });

  it('banco responde', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.body.banco).toBe('ok');
  });

  it('92 municípios vindos do banco', async () => {
    const r = await request(app).get('/api/municipios');
    expect(r.body.modo).toBe('online');
    expect(r.body.dados).toHaveLength(92);
  });

  it('"sao" traz primeiro quem começa com "sao"', async () => {
    const r = await request(app).get('/api/municipios?q=sao');
    expect(r.body.dados[0].nome.startsWith('São')).toBe(true);
  });

  it('resumo do banco bate com a soma das categorias', async () => {
    const r = await request(app).get('/api/resumo');
    expect(r.body.modo).toBe('online');
    const soma = Object.values(r.body.por_categoria as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(soma).toBe(r.body.total);
    expect(r.body.contem_dados_teste).toBe(false);
  });

  it('panorama do banco: 92 contornos, pontos dentro do RJ e totais coerentes', async () => {
    const r = await request(app).get('/api/panorama');
    expect(r.body.municipios).toHaveLength(92);
    expect(r.body.municipios.every((m: { geometria: unknown }) => m.geometria)).toBe(true);
    for (const [lon, lat, ci] of r.body.pontos as [number, number, number][]) {
      expect(lat).toBeGreaterThan(-23.6);
      expect(lat).toBeLessThan(-20.6);
      expect(lon).toBeGreaterThan(-45.1);
      expect(lon).toBeLessThan(-40.8);
      expect(r.body.categorias[ci]).toBeDefined();
    }
    const somaMunicipios = r.body.municipios.reduce((s: number, m: { unidades: number }) => s + m.unidades, 0);
    const resumo = await request(app).get('/api/resumo');
    expect(somaMunicipios).toBe(resumo.body.total);
    expect(r.body.contem_dados_teste).toBe(false);
  });

  it('fontes trazem a carga do CNES com a data do arquivo', async () => {
    const r = await request(app).get('/api/fontes');
    const cnes = r.body.dados.find((d: { fonte: string }) => d.fonte === 'cnes');
    expect(cnes.linhas_gravadas).toBeGreaterThan(4000);
    expect(cnes.arquivo_modificado_em).toBeTruthy();
  });
});
