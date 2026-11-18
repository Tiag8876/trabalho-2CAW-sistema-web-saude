// Servidor local de desenvolvimento: sobe o mesmo app Express na porta 3001.
// Na Vercel não é usado; lá quem roda o app é a função em api/index.ts.
import { existsSync } from 'node:fs';

if (existsSync('.env') && !process.env.DATABASE_URL) process.loadEnvFile('.env');
const { app } = await import('./app.js');

const porta = Number(process.env.PORT ?? 3001);
app.listen(porta, () => console.log(`API em http://localhost:${porta}/api/saude`));
