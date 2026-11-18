// Ponto de entrada da função da Vercel: exporta o app Express como default.
// O vercel.json manda todas as requisições /api/* para cá.
import app from '../server/app.js';

export default app;
