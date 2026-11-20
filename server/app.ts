// Aplicação Express com as rotas da /api. É usada tanto pela Vercel (api/index.ts)
// quanto pelo servidor local de desenvolvimento (server/dev.ts).
// Regra geral: tenta o banco; se ele não estiver configurado ou falhar, responde com a amostra real (modo offline).
import express from 'express';
import { bancoConfigurado, consultar } from './db.js';
import { DATA_AMOSTRA, municipiosAmostra, type Municipio } from './amostra.js';
import { nomeBusca } from '../shared/texto.js';

export const app = express();
app.disable('x-powered-by');

type Modo = 'online' | 'offline';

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
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    dados = await consultar<Municipio>(
      `select id, nome, lat, lon, populacao from municipios
       where nome_busca like $1
       order by (nome_busca like $2) desc, nome`,
      [`%${q}%`, `${q}%`],
    );
    const [carga] = await consultar<{ data: string }>(
      `select to_char(max(coletado_em), 'YYYY-MM-DD') as data from cargas where fonte like 'ibge%'`,
    );
    atualizadoEm = carga?.data ?? atualizadoEm;
    modo = 'online';
  } catch {
    dados = municipiosAmostra
      .filter((m) => nomeBusca(m.nome).includes(q))
      .sort((a, b) => Number(nomeBusca(b.nome).startsWith(q)) - Number(nomeBusca(a.nome).startsWith(q)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  cache(res, modo);
  res.json({ modo, fonte: { nome: 'IBGE (Localidades, Malhas e Censo 2022)', atualizado_em: atualizadoEm }, dados });
});

// Data da última carga de cada fonte (usada no rodapé "Fonte: ..., atualizado em ..." e em "Sobre os dados").
app.get('/api/fontes', async (_req, res) => {
  try {
    if (!bancoConfigurado()) throw new Error('sem banco');
    const dados = await consultar(
      `select distinct on (fonte) fonte, url, arquivo_modificado_em, coletado_em, linhas_lidas, linhas_gravadas, sem_coordenadas
       from cargas where is_teste = false order by fonte, coletado_em desc`,
    );
    cache(res, 'online');
    res.json({ modo: 'online', dados });
  } catch {
    cache(res, 'offline');
    res.json({
      modo: 'offline',
      dados: [
        { fonte: 'ibge', coletado_em: DATA_AMOSTRA },
        { fonte: 'cnes', arquivo_modificado_em: DATA_AMOSTRA, coletado_em: DATA_AMOSTRA },
      ],
    });
  }
});

// Qualquer outra rota /api que não existe responde 404 em JSON (e não com HTML).
app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

export default app;
