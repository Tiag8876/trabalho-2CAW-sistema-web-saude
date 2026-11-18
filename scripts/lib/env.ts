// Carrega o arquivo .env (se existir) para os scripts de linha de comando.
import { existsSync } from 'node:fs';

if (existsSync('.env') && !process.env.DATABASE_URL) process.loadEnvFile('.env');
