// Carga dos municípios do RJ a partir das APIs do IBGE (nível A):
// nomes (Localidades), centroides e contornos (Malhas) e população (Agregados: Censo 2022 e estimativa).
// Uso: npm run carga:ibge          -> busca nas APIs
//      npm run carga:ibge -- --offline -> usa as amostras reais de data/amostra/ (plano B)
import './lib/env.js';
import { readFileSync } from 'node:fs';
import { obterPool, fecharPool } from '../server/db.js';
import { nomeBusca } from './lib/normalizar.js';
import { DATA_AMOSTRA } from '../server/amostra.js';

const BASE = 'https://servicodados.ibge.gov.br/api';
const FONTES = {
  municipios: { url: `${BASE}/v1/localidades/estados/33/municipios`, amostra: 'ibge_municipios_rj.json' },
  centroides: { url: `${BASE}/v3/malhas/estados/33/metadados?intrarregiao=municipio`, amostra: 'ibge_malha_metadados_rj_municipios.json' },
  censo: { url: `${BASE}/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[N3[33]]`, amostra: 'ibge_populacao_censo2022_rj.json' },
  estimativa: { url: `${BASE}/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6[N3[33]]`, amostra: 'ibge_populacao_estimada_rj.json' },
  malha: {
    url: `${BASE}/v3/malhas/estados/33?formato=application/vnd.geo%2Bjson&qualidade=intermediaria&intrarregiao=municipio`,
    amostra: 'ibge_malha_rj_municipios.json',
  },
};

// Arredonda as coordenadas para 4 casas (cerca de 11 m): o desenho fica igual e o arquivo, menor.
function arredondar(c: unknown): unknown {
  return Array.isArray(c) ? c.map(arredondar) : typeof c === 'number' ? Math.round(c * 1e4) / 1e4 : c;
}

const offline = process.argv.includes('--offline');

// Busca uma URL com até 4 tentativas (as APIs públicas às vezes derrubam a conexão).
async function buscarJson(url: string): Promise<unknown> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (tentativa >= 4) throw new Error(`Falha ao buscar ${url}: ${(e as Error).message}`);
      await new Promise((ok) => setTimeout(ok, 1000 * tentativa));
    }
  }
}

async function obter(chave: keyof typeof FONTES): Promise<any> {
  const f = FONTES[chave];
  if (offline) return JSON.parse(readFileSync(`data/amostra/${f.amostra}`, 'utf8'));
  return buscarJson(f.url);
}

type Serie = { localidade: { id: string }; serie: Record<string, string> };
// Transforma a resposta do Agregados em { codigo -> { ano, valor } }.
function lerAgregado(resp: any): Map<number, { ano: number; valor: number }> {
  const mapa = new Map<number, { ano: number; valor: number }>();
  for (const s of resp[0].resultados[0].series as Serie[]) {
    const [ano, valor] = Object.entries(s.serie)[0];
    mapa.set(Number(s.localidade.id), { ano: Number(ano), valor: Number(valor) });
  }
  return mapa;
}

const [municipios, centroides, censo, estimativa, malha] = await Promise.all([
  obter('municipios'),
  obter('centroides'),
  lerAgregado(await obter('censo')),
  lerAgregado(await obter('estimativa')),
  obter('malha'),
]);
type Feicao = { properties: { codarea: string }; geometry: { type: string; coordinates: unknown } };
const malhaPor = new Map<number, Feicao['geometry']>(
  (malha.features as Feicao[]).map((f) => [Number(f.properties.codarea), f.geometry]),
);
const centroPor = new Map<number, { lat: number; lon: number }>(
  (centroides as any[]).map((c) => [Number(c.id), { lat: c.centroide.latitude, lon: c.centroide.longitude }]),
);

const pool = obterPool();
const cliente = await pool.connect();
try {
  await cliente.query('begin');
  // Na carga offline a data registrada é a da coleta da amostra, não a de hoje: é o dado que a tela vai mostrar.
  const { rows } = await cliente.query<{ id: number }>(
    'insert into cargas (fonte, url, coletado_em, linhas_lidas) values ($1, $2, $3, $4) returning id',
    [
      'ibge',
      offline ? `data/amostra/${FONTES.municipios.amostra}` : FONTES.municipios.url,
      offline ? `${DATA_AMOSTRA}T12:00:00Z` : new Date(),
      municipios.length,
    ],
  );
  const cargaId = rows[0].id;
  let gravados = 0;
  for (const m of municipios as { id: number; nome: string }[]) {
    const c = centroPor.get(m.id);
    const p = censo.get(m.id);
    const e = estimativa.get(m.id);
    await cliente.query(
      `insert into municipios (id, nome, nome_busca, lat, lon, populacao, populacao_ano,
                               populacao_estimada, populacao_estimada_ano, carga_id, is_teste)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,false)
       on conflict (id) do update set nome=excluded.nome, nome_busca=excluded.nome_busca, lat=excluded.lat,
         lon=excluded.lon, populacao=excluded.populacao, populacao_ano=excluded.populacao_ano,
         populacao_estimada=excluded.populacao_estimada, populacao_estimada_ano=excluded.populacao_estimada_ano,
         carga_id=excluded.carga_id`,
      [m.id, m.nome, nomeBusca(m.nome), c?.lat ?? null, c?.lon ?? null, p?.valor ?? null, p?.ano ?? null, e?.valor ?? null, e?.ano ?? null, cargaId],
    );
    const g = malhaPor.get(m.id);
    if (g) {
      await cliente.query(
        `insert into malhas_municipio (municipio_id, geometria, qualidade, carga_id) values ($1, $2, 'intermediaria', $3)
         on conflict (municipio_id) do update set geometria = excluded.geometria, qualidade = excluded.qualidade, carga_id = excluded.carga_id`,
        [m.id, JSON.stringify({ type: g.type, coordinates: arredondar(g.coordinates) }), cargaId],
      );
    }
    gravados++;
  }
  await cliente.query('update cargas set linhas_gravadas = $1 where id = $2', [gravados, cargaId]);
  await cliente.query('commit');
  const semCentro = (municipios as { id: number }[]).filter((m) => !centroPor.has(m.id)).length;
  const semPop = (municipios as { id: number }[]).filter((m) => !censo.has(m.id)).length;
  const semMalha = (municipios as { id: number }[]).filter((m) => !malhaPor.has(m.id)).length;
  console.log(
    `IBGE: ${gravados} municípios gravados (sem centroide: ${semCentro}, sem população: ${semPop}, sem contorno: ${semMalha})${offline ? ' [offline]' : ''}`,
  );
} catch (e) {
  await cliente.query('rollback');
  throw e;
} finally {
  cliente.release();
  await fecharPool();
}
