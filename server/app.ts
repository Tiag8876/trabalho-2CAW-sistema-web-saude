// Aplicação Express com as rotas da /api. É usada tanto pela Vercel (api/index.ts)
// quanto pelo servidor local de desenvolvimento (server/dev.ts).
import express from 'express';

export const app = express();
app.disable('x-powered-by');

// Rota de saúde: confirma que a API está no ar. Nas próximas etapas também vai testar o banco.
app.get('/api/saude', (_req, res) => {
  res.json({ ok: true, servico: 'bussola-sus', horario: new Date().toISOString() });
});

// Qualquer outra rota /api que não existe responde 404 em JSON (e não com HTML).
app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' });
});

export default app;
