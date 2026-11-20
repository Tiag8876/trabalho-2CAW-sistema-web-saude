// Servidor local de desenvolvimento: sobe o mesmo app Express na porta 3001.
// Na Vercel não é usado; lá quem roda o app é a função em api/index.ts.
import { existsSync } from 'node:fs';

if (existsSync('.env') && !process.env.DATABASE_URL) process.loadEnvFile('.env');
const { app: api } = await import('./app.js');
const { default: express } = await import('express');
const { gzipSync } = await import('node:zlib');

// A Vercel comprime as respostas (gzip) sozinha. Aqui no servidor local fazemos o mesmo com o JSON,
// para as medições de desempenho (Lighthouse) valerem como em produção.
const app = express();
app.use((req, res, next) => {
  if (!/\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) return next();
  const enviar = res.json.bind(res);
  res.json = (corpo: unknown) => {
    const bruto = Buffer.from(JSON.stringify(corpo));
    if (bruto.length < 1024) return enviar(corpo);
    res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return res.end(gzipSync(bruto));
  };
  next();
});
app.use(api);

const porta = Number(process.env.PORT ?? 3001);
app.listen(porta, () => console.log(`API em http://localhost:${porta}/api/saude`));
