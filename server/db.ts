// Conexão com o PostgreSQL. Usa DATABASE_URL (Postgres local ou Neon).
// Sem DATABASE_URL a API continua funcionando em modo offline, com as amostras de data/amostra/.
import pg from 'pg';

let pool: pg.Pool | null = null;

export function bancoConfigurado(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function obterPool(): pg.Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL não configurada');
    const local = /localhost|127\.0\.0\.1/.test(url);
    pool = new pg.Pool({
      connectionString: url,
      ssl: local ? false : { rejectUnauthorized: true },
      max: 5,
      // Se o banco não responder em 4 s, a rota desiste e cai no plano B (o Neon acorda em ~1 s).
      connectionTimeoutMillis: 4000,
      // Nenhuma consulta da API deve passar de 5 s.
      statement_timeout: 5000,
    });
  }
  return pool;
}

// Atalho para rodar uma consulta e receber só as linhas.
export async function consultar<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await obterPool().query<T>(sql, params);
  return r.rows;
}

export async function fecharPool(): Promise<void> {
  if (pool) await pool.end();
  pool = null;
}
