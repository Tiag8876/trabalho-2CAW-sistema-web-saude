// Aplicação Express com as rotas da /api. É usada tanto pela Vercel (api/index.ts)
// quanto pelo servidor local de desenvolvimento (server/dev.ts).
// Regra geral: tenta o banco; se ele não estiver configurado ou falhar, responde com a amostra real (modo offline).
// Dados de teste (is_teste = true) ficam de fora, a não ser que a chamada peça ?teste=1. Nesse caso a resposta
// traz contem_dados_teste: true e o front mostra o aviso "Dados de teste, não são reais".
import express from 'express';
import { bancoConfigurado, consultar } from './db.js';
import { bairrosAmostra, DATA_AMOSTRA, municipiosAmostra, panoramaAmostra, resumoAmostra, unidadesAmostra, type Municipio } from './amostra.js';
import { obterPanorama, obterResumo } from './panorama.js';
import { consultarCep, ErroCep } from './cep.js';
import { CAMPOS_BAIRRO, contornoDoBairro, obterBairros, type BairroLista } from './bairros.js';
import { CAMPOS_PONTO, nivelDoTipo, obterPontosMapa, obterUnidade, type FichaUnidade, type PontoMapa } from './unidades.js';
import { nomeBusca } from '../shared/texto.js';

export const app = express();
app.disable('x-powered-by');

type Modo = 'online' | 'offline';

/** A chamada pediu para incluir os dados de teste? (?teste=1) */
function incluirTeste(req: express.Request): boolean {
  return req.query.teste === '1';
}

// Cache na CDN da Vercel: os dados só mudam quando rodamos uma carga nova.
function cache(res: express.Response, modo: Modo) {
  res.set('Cache-Control', modo === 'online' ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60');
}

// Rota de saúde: diz se a API está no ar e se o banco responde.
app.get('/api/saude', async (_req, res) => {
  let banco: 'ok' | 'indisponivel' | 'nao_configurado' = 'nao_configurado';
  if (bancoConfigurado()) {
    try {
      await consultar('select 1');
      banco = 'ok';
    } catch {
      banco = 'indisponivel';
    }
  }
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, servico: 'bussola-sus', banco, horario: new Date().toISOString() });
});

// Lista ou busca municípios do RJ. ?q=nite -> Niterói. Sem q, devolve os 92.
app.get('/api/municipios', async (req, res) => {
  const q = nomeBusca(String(req.query.q ?? '')).slice(0, 60);
  let modo: Modo = 'offline';
  let dados: Municipio[];
  let atualizadoEm = DATA_AMOSTRA;
  let dataTeste: string | null = null;
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    dados = await consultar<Municipio>(
      `select id, nome, lat, lon, populacao, is_teste from municipios
       where nome_busca like $1 and (is_teste = false or $3)
       order by (nome_busca like $2) desc, nome`,
      [`%${q}%`, `${q}%`, incluirTeste(req)],
    );
    const [carga] = await consultar<{ data: string }>(
      `select to_char(max(coletado_em), 'YYYY-MM-DD') as data from cargas where fonte = 'ibge' and is_teste = false`,
    );
    atualizadoEm = carga?.data ?? atualizadoEm;
    if (dados.some((m) => m.is_teste)) {
      const [teste] = await consultar<{ data: string }>(
        `select to_char(max(coletado_em), 'YYYY-MM-DD') as data from cargas where is_teste = true`,
      );
      dataTeste = teste?.data ?? null;
    }
    modo = 'online';
  } catch {
    dados = municipiosAmostra
      .filter((m) => nomeBusca(m.nome).includes(q))
      .sort((a, b) => Number(nomeBusca(b.nome).startsWith(q)) - Number(nomeBusca(a.nome).startsWith(q)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  cache(res, modo);
  res.json({
    modo,
    fonte: { nome: 'IBGE (Localidades, Malhas e Censo 2022)', atualizado_em: atualizadoEm },
    contem_dados_teste: dados.some((m) => m.is_teste),
    // Quando há linhas de teste, a fonte delas também é informada, para a tela não atribuir dado inventado ao IBGE.
    ...(dataTeste && { fonte_teste: { nome: 'Dados de teste, não são reais (scripts/seed-teste.ts)', atualizado_em: dataTeste } }),
    dados,
  });
});

// Data da última carga de cada fonte (usada no rodapé "Fonte: ..., atualizado em ..." e em "Sobre os dados").
app.get('/api/fontes', async (req, res) => {
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const dados = await consultar<{ is_teste: boolean }>(
      `select distinct on (fonte) fonte, url, arquivo_modificado_em, coletado_em, linhas_lidas, linhas_gravadas,
              sem_coordenadas, is_teste
       from cargas where is_teste = false or $1 order by fonte, coletado_em desc`,
      [incluirTeste(req)],
    );
    cache(res, 'online');
    res.json({ modo: 'online', contem_dados_teste: dados.some((d) => d.is_teste), dados });
  } catch {
    cache(res, 'offline');
    res.json({
      modo: 'offline',
      contem_dados_teste: false,
      dados: [
        { fonte: 'ibge', coletado_em: DATA_AMOSTRA },
        { fonte: 'cnes', arquivo_modificado_em: DATA_AMOSTRA, coletado_em: DATA_AMOSTRA },
      ],
    });
  }
});

// Data do arquivo do CNES da última carga (para "Fonte: ..., atualizado em ...").
async function dataCnes(): Promise<string> {
  const [c] = await consultar<{ data: string }>(
    `select to_char(arquivo_modificado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as data
     from cargas where fonte = 'cnes' and is_teste = false order by coletado_em desc limit 1`,
  );
  return c?.data ?? DATA_AMOSTRA;
}

// Totais da rede no estado: quantas unidades de cada tipo (tela inicial).
app.get('/api/resumo', async (req, res) => {
  const teste = incluirTeste(req);
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const resumo = await obterResumo(teste);
    const [qtTeste] = teste ? await consultar<{ n: number }>('select count(*)::int as n from unidades where is_teste') : [{ n: 0 }];
    cache(res, 'online');
    res.json({ modo: 'online', fonte: { nome: 'CNES/Ministério da Saúde', atualizado_em: await dataCnes() }, contem_dados_teste: qtTeste.n > 0, ...resumo });
  } catch {
    const { fonte, atualizado_em, ...resumo } = resumoAmostra;
    cache(res, 'offline');
    res.json({ modo: 'offline', fonte: { nome: 'CNES/Ministério da Saúde', atualizado_em }, contem_dados_teste: false, ...resumo });
  }
});

// Panorama do estado: contorno de cada município e posição de cada unidade (mapa da tela inicial).
app.get('/api/panorama', async (req, res) => {
  const teste = incluirTeste(req);
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const panorama = await obterPanorama(teste);
    cache(res, 'online');
    res.json({
      modo: 'online',
      fonte: { nome: 'CNES/Ministério da Saúde e IBGE (Malhas)', atualizado_em: await dataCnes() },
      contem_dados_teste: panorama.municipios.some((m) => m.is_teste),
      ...panorama,
    });
  } catch {
    const { fonte, atualizado_em, ...panorama } = panoramaAmostra;
    cache(res, 'offline');
    res.json({ modo: 'offline', fonte: { nome: 'CNES/Ministério da Saúde e IBGE (Malhas)', atualizado_em }, contem_dados_teste: false, ...panorama });
  }
});

// Contorno oficial (IBGE) de um município, para o mapa enquadrar o município inteiro e desenhar a borda.
app.get('/api/municipios/:id/contorno', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ erro: 'Código de município inválido' });
  let modo: Modo = 'offline';
  let dados: { id: number; nome: string; geometria: unknown } | null = null;
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const [m] = await consultar<{ id: number; nome: string; geometria: unknown }>(
      `select m.id, m.nome, mm.geometria from municipios m join malhas_municipio mm on mm.municipio_id = m.id where m.id = $1`,
      [id],
    );
    dados = m ?? null;
    modo = 'online';
  } catch {
    const m = (panoramaAmostra.municipios as { id: number; nome: string; geometria: unknown }[]).find((x) => x.id === id);
    dados = m ? { id: m.id, nome: m.nome, geometria: m.geometria } : null;
  }
  if (!dados) return res.status(404).json({ erro: 'Município sem contorno' });
  cache(res, modo);
  res.json({ modo, fonte: { nome: 'IBGE (Malhas)', atualizado_em: DATA_AMOSTRA }, dados });
});

// CEP -> ponto no mapa (endereço: BrasilAPI ou ViaCEP; ponto: Nominatim/OpenStreetMap). Só estado do RJ. Nada é gravado.
app.get('/api/cep/:cep', async (req, res) => {
  try {
    const r = await consultarCep(String(req.params.cep));
    // Sem coordenada do CEP: usa o centro do município (IBGE).
    if (r.lat == null) {
      const m = municipiosAmostra.find((x) => x.id === r.municipio_id);
      r.lat = m?.lat ?? null;
      r.lon = m?.lon ?? null;
    }
    res.set('Cache-Control', 'public, s-maxage=86400');
    res.json({ fonte: { nome: `${r.fonte} e OpenStreetMap (apoio, não governamentais)` }, dados: r });
  } catch (e) {
    const status = e instanceof ErroCep ? e.status : 502;
    res.set('Cache-Control', 'no-store');
    res.status(status).json({ erro: e instanceof ErroCep ? e.message : 'Não foi possível consultar o CEP agora.' });
  }
});

// Bairros para a busca, no formato compacto [nome, município, lat, lon, unidades]. Vêm do campo "bairro" do CNES.
app.get('/api/bairros', async (_req, res) => {
  const fonte = 'CNES/Ministério da Saúde (bairro informado no cadastro de cada unidade)';
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const dados = await obterBairros();
    cache(res, 'online');
    res.json({ modo: 'online', fonte: { nome: fonte, atualizado_em: await dataCnes() }, contem_dados_teste: false, campos: CAMPOS_BAIRRO, dados });
  } catch {
    cache(res, 'offline');
    res.json({ modo: 'offline', fonte: { nome: fonte, atualizado_em: bairrosAmostra.atualizado_em }, contem_dados_teste: false, campos: CAMPOS_BAIRRO, dados: bairrosAmostra.dados as BairroLista[] });
  }
});

// Contorno de um bairro (OpenStreetMap), para o mapa destacar o bairro escolhido na busca. Sem contorno: dados null.
app.get('/api/bairros/contorno', async (req, res) => {
  const nome = String(req.query.nome ?? '').trim().slice(0, 60);
  const municipio = String(req.query.municipio ?? '').trim().slice(0, 60);
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const noRj = lat > -23.5 && lat < -20.7 && lon > -44.95 && lon < -40.9;
  if (nome.length < 3 || municipio.length < 3 || !noRj) return res.status(400).json({ erro: 'Informe nome, municipio, lat e lon do bairro.' });
  let geometria = null;
  try {
    geometria = await contornoDoBairro(nome, municipio, lat, lon);
  } catch {
    /* OpenStreetMap fora do ar: o mapa só enquadra as unidades do bairro */
  }
  res.set('Cache-Control', geometria ? 'public, s-maxage=604800, stale-while-revalidate=2592000' : 'public, s-maxage=300');
  res.json({ fonte: { nome: 'OpenStreetMap (apoio, não governamental)' }, dados: geometria ? { geometria } : null });
});

// Todas as unidades com localização, no formato compacto [cnes, nome, lat, lon, categoria, município] (mapa).
app.get('/api/unidades/mapa', async (req, res) => {
  const teste = incluirTeste(req);
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const dados = await obterPontosMapa(teste);
    cache(res, 'online');
    res.json({
      modo: 'online',
      fonte: { nome: 'CNES/Ministério da Saúde', atualizado_em: await dataCnes() },
      contem_dados_teste: teste && dados.some((d) => d[0].startsWith('T')),
      campos: CAMPOS_PONTO,
      dados,
    });
  } catch {
    const dados: PontoMapa[] = (unidadesAmostra.dados as FichaUnidade[])
      .filter((u) => u.lat != null && u.lon != null)
      .map((u) => [u.cnes, u.nome, u.lat!, u.lon!, u.categoria, u.municipio_id ?? 0, u.atende_sus ? 1 : 0, nomeBusca(u.bairro ?? ''), nivelDoTipo(null, u.tipo, u.turno, u.nome)]);
    cache(res, 'offline');
    res.json({ modo: 'offline', fonte: { nome: 'CNES/Ministério da Saúde', atualizado_em: unidadesAmostra.atualizado_em }, contem_dados_teste: false, campos: CAMPOS_PONTO, dados });
  }
});

// Ficha completa de uma unidade (quando a pessoa clica nela no mapa).
app.get('/api/unidades/:cnes', async (req, res) => {
  const cnes = String(req.params.cnes).replace(/[^0-9A-Za-z]/g, '').slice(0, 12);
  let modo: Modo = 'offline';
  let unidade: FichaUnidade | null = null;
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    unidade = await obterUnidade(cnes, incluirTeste(req));
    modo = 'online';
  } catch {
    unidade = (unidadesAmostra.dados as FichaUnidade[]).find((u) => u.cnes === cnes) ?? null;
  }
  if (!unidade) return res.status(404).json({ erro: 'Unidade não encontrada' });
  cache(res, modo);
  res.json({ modo, fonte: { nome: 'CNES/Ministério da Saúde', atualizado_em: modo === 'online' ? await dataCnes() : unidadesAmostra.atualizado_em }, contem_dados_teste: unidade.is_teste, dados: unidade });
});

// Qualquer outra rota /api que não existe responde 404 em JSON (e não com HTML).
app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

export default app;
