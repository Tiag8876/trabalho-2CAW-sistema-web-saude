// Aplica as migrations de db/migrations/ em ordem. Guarda as já aplicadas na tabela schema_migrations,
// então rodar de novo não repete nada. Cada arquivo roda dentro de uma transação.
import './lib/env.js';
import { readdirSync, readFileSync } from 'node:fs';
import { obterPool, fecharPool } from '../server/db.js';

const pasta = 'db/migrations';
const pool = obterPool();
await pool.query('create table if not exists schema_migrations (nome text primary key, aplicada_em timestamptz not null default now())');
const feitas = new Set((await pool.query<{ nome: string }>('select nome from schema_migrations')).rows.map((r) => r.nome));

for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith('.sql')).sort()) {
  if (feitas.has(arquivo)) {
    console.log(`já aplicada: ${arquivo}`);
    continue;
  }
  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    await cliente.query(readFileSync(`${pasta}/${arquivo}`, 'utf8'));
    await cliente.query('insert into schema_migrations (nome) values ($1)', [arquivo]);
    await cliente.query('commit');
    console.log(`aplicada: ${arquivo}`);
  } catch (e) {
    await cliente.query('rollback');
    throw e;
  } finally {
    cliente.release();
  }
}
await fecharPool();
