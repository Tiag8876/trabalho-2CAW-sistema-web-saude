// Dados de TESTE (fictícios) para desenvolver e demonstrar o sistema. Regras do enunciado:
// - nada de dado real de pessoa: nomes inventados com "Teste", telefone sempre vazio;
// - toda linha gerada tem is_teste = true;
// - casos de borda: município sem unidades, valor muito alto, população vazia, mês sem dados,
//   unidade sem coordenadas e unidade sem bairro;
// - repetível: limparTeste() + gerarTeste() sempre produz o mesmo resultado (semente fixa).
import type pg from 'pg';
import { criarAleatorio } from './aleatorio.js';
import { nomeBusca } from '../../shared/texto.js';
import { garantirTiposReais } from './tipos.js';

/**
 * Códigos que nunca coincidem com um real:
 * - município: códigos IBGE começam pelo código da UF (11 a 53); os de teste começam com 99;
 * - CNES: todo código real é só números (conferido no arquivo do Brasil inteiro); os de teste começam com "T"
 *   (há CNES reais que começam com 99, por isso não usamos números).
 */
export const PRIMEIRO_MUNICIPIO_TESTE = 9900001;
export function cnesTeste(n: number): string {
  return `T${String(n).padStart(6, '0')}`;
}

const NOMES_MUNICIPIOS = [
  'Aurora', 'Bela Vista', 'Campo Sereno', 'Dois Rios', 'Esperança', 'Fonte Clara', 'Girassol', 'Horizonte',
  'Ipê Amarelo', 'Jardim Novo', 'Lagoa Azul', 'Morro Verde', 'Nascente', 'Oásis', 'Pedra Branca', 'Quatro Ventos',
  'Recanto', 'Serra Alta',
];
const NOMES_BAIRROS = ['Centro', 'Jardim', 'Vila Nova', 'Alto', 'Prainha', 'Boa Vista', 'Parque', 'Retiro'];
const TURNOS = [
  'ATENDIMENTOS NOS TURNOS DA MANHA E A TARDE',
  'ATENDIMENTO CONTINUO DE 24 HORAS/DIA (PLANTAO:INCLUI SABADOS, DOMINGOS E FERIADOS)',
  'ATENDIMENTO SOMENTE PELA MANHA',
];

/** Tipos de teste (códigos 901 e 902, que não existem no CNES). */
const TIPOS_TESTE = [
  { id: 901, descricao: 'TIPO DE TESTE - ATENCAO BASICA', categoria: 'ubs' },
  { id: 902, descricao: 'TIPO DE TESTE - URGENCIA', categoria: 'upa' },
];

/** Modelo de cada tipo de unidade gerada: código do tipo, prefixo do nome e indicadores coerentes. */
const MODELOS = [
  { tipo: 2, prefixo: 'UBS Teste', hospitalar: false, turno24h: false },
  { tipo: 901, prefixo: 'Posto Teste', hospitalar: false, turno24h: false },
  { tipo: 73, prefixo: 'UPA Teste', hospitalar: false, turno24h: true },
  { tipo: 902, prefixo: 'Pronto Atendimento Teste', hospitalar: false, turno24h: true },
  { tipo: 5, prefixo: 'Hospital Teste', hospitalar: true, turno24h: true },
  { tipo: 7, prefixo: 'Maternidade Teste', hospitalar: true, turno24h: true },
  { tipo: 70, prefixo: 'CAPS Teste', hospitalar: false, turno24h: false },
  { tipo: 4, prefixo: 'Policlínica Teste', hospitalar: false, turno24h: false },
] as const;

/** Meses do histórico de teste: nov/2025 a nov/2026, sem maio/2026 ("período sem dados"). */
export const MES_SEM_DADOS = '2026-05';
function mesesDoHistorico(): string[] {
  const meses: string[] = [];
  for (let i = 0; i < 13; i++) {
    const d = new Date(Date.UTC(2025, 10 + i, 1));
    const mes = d.toISOString().slice(0, 7);
    if (mes !== MES_SEM_DADOS) meses.push(mes);
  }
  return meses;
}

/** Apaga só as linhas de teste, na ordem que respeita as chaves estrangeiras. Devolve quantas saíram por tabela. */
export async function limparTeste(c: pg.PoolClient): Promise<Record<string, number>> {
  const apagadas: Record<string, number> = {};
  for (const tabela of ['contagens_carga', 'unidades', 'bairros', 'municipios', 'tipos_unidade', 'cargas']) {
    const r = await c.query(`delete from ${tabela} where is_teste = true`);
    apagadas[tabela] = r.rowCount ?? 0;
  }
  return apagadas;
}

/** Gera todos os dados de teste. Chamar depois de limparTeste(), dentro de uma transação. */
export async function gerarTeste(c: pg.PoolClient): Promise<Record<string, number>> {
  const sorte = criarAleatorio(20261118);
  const meses = mesesDoHistorico();

  // 1) Cargas: uma por mês do histórico. A mais recente é a "dona" das unidades de teste.
  const cargaPorMes = new Map<string, number>();
  for (const mes of meses) {
    const r = await c.query<{ id: number }>(
      `insert into cargas (fonte, url, arquivo_modificado_em, coletado_em, is_teste)
       values ('cnes (teste)', 'gerado por scripts/seed-teste.ts', $1, $1, true) returning id`,
      [`${mes}-01T12:00:00Z`],
    );
    cargaPorMes.set(mes, r.rows[0].id);
  }
  const cargaAtual = cargaPorMes.get(meses[meses.length - 1])!;

  // 2) Tipos: os reais usados pelas unidades de teste (caso a carga do CNES ainda não tenha rodado) e os de teste.
  await garantirTiposReais(c);
  for (const t of TIPOS_TESTE) {
    await c.query('insert into tipos_unidade (id, descricao, categoria, is_teste) values ($1, $2, $3, true)', [t.id, t.descricao, t.categoria]);
  }

  // 3) Municípios: 18 "normais" + 2 casos de borda. Centroides NO MAR, ao sul de Cabo Frio,
  //    para que um ponto de teste nunca seja confundido com um lugar real no mapa.
  type MunicipioTeste = { id: number; nome: string; lat: number; lon: number; populacao: number | null; papel: 'normal' | 'vazio' | 'lotado' };
  const municipios: MunicipioTeste[] = NOMES_MUNICIPIOS.map((n, i) => ({
    id: PRIMEIRO_MUNICIPIO_TESTE + i,
    nome: `Município Teste ${n}`,
    lat: sorte.entre(-23.5, -23.3),
    lon: sorte.entre(-42.6, -41.6),
    populacao: n === 'Oásis' ? null : sorte.inteiro(2_000, 400_000), // borda: população vazia
    papel: 'normal',
  }));
  municipios.push(
    { id: PRIMEIRO_MUNICIPIO_TESTE + 18, nome: 'Município Teste Sem Unidades', lat: -23.42, lon: -41.9, populacao: 15_000, papel: 'vazio' },
    { id: PRIMEIRO_MUNICIPIO_TESTE + 19, nome: 'Município Teste Lotado', lat: -23.36, lon: -42.3, populacao: 2_000, papel: 'lotado' },
  );
  for (const m of municipios) {
    await c.query(
      `insert into municipios (id, nome, nome_busca, lat, lon, populacao, populacao_ano, carga_id, is_teste)
       values ($1, $2, $3, $4, $5, $6, $7, $8, true)`,
      [m.id, m.nome, nomeBusca(m.nome), m.lat, m.lon, m.populacao, m.populacao === null ? null : 2022, cargaAtual],
    );
  }

  // 4) Bairros: 1 a 3 por município (menos no município sem unidades), no máximo 30.
  const bairrosPorMunicipio = new Map<number, { id: number; nome: string; lat: number; lon: number }[]>();
  let totalBairros = 0;
  // O "lotado" vem primeiro, para os seus 30 postos terem bairro antes de o limite de 30 bairros ser atingido.
  const ordemBairros = [...municipios].sort((a, b) => Number(b.papel === 'lotado') - Number(a.papel === 'lotado'));
  for (const m of ordemBairros) {
    if (m.papel === 'vazio' || totalBairros >= 30) continue;
    const quantos = Math.min(m.papel === 'lotado' ? 3 : sorte.inteiro(1, 2), 30 - totalBairros);
    const lista = [];
    for (let i = 0; i < quantos; i++) {
      const nome = `${NOMES_BAIRROS[i]} Teste`;
      const lat = m.lat + sorte.entre(-0.02, 0.02);
      const lon = m.lon + sorte.entre(-0.02, 0.02);
      const r = await c.query<{ id: number }>(
        'insert into bairros (municipio_id, nome, nome_busca, lat, lon, is_teste) values ($1, $2, $3, $4, $5, true) returning id',
        [m.id, nome, nomeBusca(nome), lat, lon],
      );
      lista.push({ id: r.rows[0].id, nome, lat, lon });
    }
    bairrosPorMunicipio.set(m.id, lista);
    totalBairros += quantos;
  }

  // 5) Unidades: 2 por município normal (40) + 30 UBS no "lotado" (valor muito alto: 150 por 10 mil hab.).
  //    Duas unidades ficam sem coordenadas e algumas sem bairro. Telefone sempre vazio.
  let cnes = 1;
  let totalUnidades = 0;
  let semCoordenadas = 0;
  async function inserirUnidade(m: MunicipioTeste, modelo: (typeof MODELOS)[number], ordem: number) {
    const bairros = bairrosPorMunicipio.get(m.id) ?? [];
    const bairro = bairros.length && sorte.chance(0.85) ? sorte.escolher(bairros) : null; // borda: sem bairro
    const semPonto = totalUnidades === 5 || totalUnidades === 23; // borda: duas sem coordenadas
    const lat = semPonto ? null : (bairro?.lat ?? m.lat) + sorte.entre(-0.01, 0.01);
    const lon = semPonto ? null : (bairro?.lon ?? m.lon) + sorte.entre(-0.01, 0.01);
    if (semPonto) semCoordenadas++;
    const obstetrico = modelo.tipo === 7 || (modelo.tipo === 5 && sorte.chance(0.3));
    const nome = `${modelo.prefixo} ${m.nome.replace('Município Teste ', '')} ${ordem}`;
    await c.query(
      `insert into unidades (cnes, nome, nome_busca, tipo_id, municipio_id, bairro_id, logradouro, numero, bairro, cep,
         telefone, lat, lon, tem_localizacao, turno, atende_sus, natureza_publica, st_ambulatorial, st_hospitalar,
         st_centro_cirurgico, st_centro_obstetrico, st_neonatal, eh_maternidade, carga_id, is_teste)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,null,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,true)`,
      [
        cnesTeste(cnes++), nome, nomeBusca(nome), modelo.tipo, m.id, bairro?.id ?? null,
        `Rua Fictícia ${sorte.inteiro(1, 99)}`, String(sorte.inteiro(1, 999)), bairro?.nome ?? null, '00000000',
        lat, lon, !semPonto, modelo.turno24h ? TURNOS[1] : sorte.escolher([TURNOS[0], TURNOS[2]]),
        sorte.chance(0.8), sorte.chance(0.7), !modelo.hospitalar || sorte.chance(0.5), modelo.hospitalar,
        modelo.hospitalar && sorte.chance(0.7), obstetrico, obstetrico && sorte.chance(0.6),
        (modelo.tipo === 5 || modelo.tipo === 7) && obstetrico, cargaAtual,
      ],
    );
    totalUnidades++;
  }
  for (const m of municipios) {
    if (m.papel === 'vazio') continue; // borda: município sem nenhuma unidade
    if (m.papel === 'lotado') {
      for (let i = 1; i <= 30; i++) await inserirUnidade(m, MODELOS[0], i);
      continue;
    }
    for (let i = 1; i <= 2; i++) await inserirUnidade(m, sorte.escolher(MODELOS), i);
  }

  // 6) Histórico: o último mês reflete as unidades geradas; os meses anteriores variam um pouco para trás.
  const atuais = await c.query<{ municipio_id: number; categoria: string; quantidade: number }>(
    `select m.id as municipio_id, c.categoria,
            count(u.id) filter (where (c.categoria = 'maternidade' and u.eh_maternidade)
                                   or (c.categoria <> 'maternidade' and t.categoria = c.categoria))::int as quantidade
     from municipios m
     cross join (values ('ubs'), ('upa'), ('hospital'), ('caps'), ('policlinica'), ('maternidade')) as c(categoria)
     left join unidades u on u.municipio_id = m.id and u.is_teste = true
     left join tipos_unidade t on t.id = u.tipo_id
     where m.is_teste = true
     group by m.id, c.categoria
     order by m.id, c.categoria`, // ordem fixa: cada linha recebe sempre o mesmo sorteio
  );
  let totalContagens = 0;
  for (const linha of atuais.rows) {
    for (let k = 0; k < meses.length; k++) {
      const mesesAtras = meses.length - 1 - k;
      const variacao = mesesAtras === 0 ? 0 : Math.round(sorte.entre(-1, 0.4) * Math.min(mesesAtras, 3) * 0.4);
      const quantidade = Math.max(0, linha.quantidade + variacao);
      await c.query(
        'insert into contagens_carga (carga_id, municipio_id, categoria, quantidade, is_teste) values ($1, $2, $3, $4, true)',
        [cargaPorMes.get(meses[k]), linha.municipio_id, linha.categoria, quantidade],
      );
      totalContagens++;
    }
  }
  await c.query('update cargas set linhas_gravadas = $1, sem_coordenadas = $2 where id = $3', [totalUnidades, semCoordenadas, cargaAtual]);

  return {
    cargas: meses.length,
    tipos_unidade: TIPOS_TESTE.length,
    municipios: municipios.length,
    bairros: totalBairros,
    unidades: totalUnidades,
    contagens_carga: totalContagens,
  };
}
