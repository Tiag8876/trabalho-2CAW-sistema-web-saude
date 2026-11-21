// Copia as tabelas e os dados reais (nunca os de teste) do Postgres local para o Neon, pela API SQL em HTTPS.
// Existe porque a máquina de desenvolvimento na nuvem não alcança a porta 5432 do Neon, só HTTPS.
// Uso: NEON_URL='postgresql://...' npm run neon:copiar   (a conexão vem só da variável; nunca gravar em arquivo)
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
const URL_NEON = process.env.NEON_URL;
if (!URL_NEON) throw new Error('Defina NEON_URL com a conexão do Neon.');
const host = new URL(URL_NEON.replace(/^postgresql:/, 'https:')).hostname;
async function neon(queries) {
  const r = await fetch(`https://${host}/sql`, { method: 'POST', headers: { 'Neon-Connection-String': URL_NEON, 'Content-Type': 'application/json' }, body: JSON.stringify({ queries }) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 500)}`);
  return JSON.parse(t).results;
}
const local = new pg.Client({ connectionString: 'postgres://postgres:postgres@localhost:5432/bussola' });
await local.connect();

await neon([{ query: 'create table if not exists schema_migrations (nome text primary key, aplicada_em timestamptz not null default now())', params: [] }]);
const feitas = new Set((await neon([{ query: 'select nome from schema_migrations', params: [] }]))[0].rows.map((r) => r.nome));
for (const arq of readdirSync('db/migrations').filter((f) => f.endsWith('.sql')).sort()) {
  if (feitas.has(arq)) { console.log('já aplicada:', arq); continue; }
  const sql = readFileSync(`db/migrations/${arq}`, 'utf8').replace(/--.*$/gm, '');
  const partes = sql.split(';').map((s) => s.trim()).filter(Boolean).map((query) => ({ query, params: [] }));
  partes.push({ query: 'insert into schema_migrations (nome) values ($1)', params: [arq] });
  await neon(partes);
  console.log('aplicada:', arq, `(${partes.length - 1} comandos)`);
}

// Só a última carga de cada fonte (as antigas ainda tinham unidades particulares sem SUS).
const ultimas = await local.query("select id from cargas where not is_teste and (id = (select max(id) from cargas where fonte = 'cnes' and not is_teste) or fonte = 'ibge' and id > (select max(id) - 3 from cargas where fonte = 'ibge' and not is_teste))");
const CARGAS = `(${ultimas.rows.map((r) => r.id).join(',')})`;
const tabelas = [
  ['cargas', `not is_teste and id in ${CARGAS}`],
  ['municipios', 'not is_teste'],
  ['tipos_unidade', 'not is_teste'],
  ['malhas_municipio', 'true'],
  ['unidades', 'not is_teste'],
  ['contagens_carga', `not is_teste and carga_id in ${CARGAS}`],
];
const qs = [{ query: 'truncate contagens_carga, unidades, malhas_municipio, bairros, tipos_unidade, municipios, cargas restart identity cascade', params: [] }];
for (const [t, onde] of tabelas) {
  const { rows } = await local.query(`select to_jsonb(x) j from ${t} x where ${onde}`);
  const lote = t === 'malhas_municipio' ? 10 : 400;
  for (let i = 0; i < rows.length; i += lote)
    qs.push({ query: `insert into ${t} select * from jsonb_populate_recordset(null::${t}, $1::jsonb)`, params: [JSON.stringify(rows.slice(i, i + lote).map((r) => r.j))] });
  console.log(t, rows.length);
}
for (const t of ['cargas', 'unidades']) qs.push({ query: `select setval('${t}_id_seq', (select max(id) from ${t}))`, params: [] });
// Tudo numa transação só: ou entra tudo, ou nada.
const tam = JSON.stringify({ queries: qs }).length;
console.log('corpo', (tam / 1e6).toFixed(1), 'MB');
await neon(qs);
console.log('ok');
await local.end();
