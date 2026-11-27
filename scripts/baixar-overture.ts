// Baixa da Overture Maps (base aberta e gratuita de lugares, mantida pela Linux Foundation com dados de Meta, Microsoft e outros)
// só os estabelecimentos de saúde do estado do RJ, e grava em data/geocode/overture_rj.json. Sem chave e sem conta.
// Uso: npm run carga:overture. O DuckDB lê os arquivos parquet direto do bucket público, filtrando pela caixa do RJ.
import { writeFileSync } from 'node:fs';
import { DuckDBInstance } from '@duckdb/node-api';

export const RELEASE = process.env.OVERTURE_RELEASE ?? '2026-11-18.0';
const ARQUIVO = 'data/geocode/overture_rj.json';
const EXT = process.env.DUCKDB_EXT_DIR; // pasta com httpfs/spatial já baixados (máquina sem acesso http às extensões)

const c = await (await DuckDBInstance.create(':memory:')).connect();
for (const e of ['httpfs', 'spatial']) await c.run(EXT ? `LOAD '${EXT}/${e}.duckdb_extension'` : `INSTALL ${e}; LOAD ${e}`);
const proxy = (process.env.HTTPS_PROXY ?? process.env.https_proxy ?? '').replace(/^https?:\/\//, '');
if (proxy) await c.run(`SET http_proxy='${proxy}'`);
if (process.env.AWS_CA_BUNDLE) await c.run(`SET ca_cert_file='${process.env.AWS_CA_BUNDLE}'`);
await c.run(`SET s3_region='us-west-2'`);

const r = await c.runAndReadAll(`
  select names.primary nome, basic_category cat, round(confidence, 3) conf,
         round(st_y(geometry), 7) lat, round(st_x(geometry), 7) lon, addresses[1].freeform rua, addresses[1].locality cidade, addresses[1].postcode cep
  from read_parquet('s3://overturemaps-us-west-2/release/${RELEASE}/theme=places/type=place/*')
  where bbox.xmin between -44.95 and -40.90 and bbox.ymin between -23.40 and -20.70
    and array_to_string(taxonomy.hierarchy, '>') like 'health_care%'
    and not regexp_matches(array_to_string(taxonomy.hierarchy, '>'), 'dental|vision|veterin')
  order by lat, lon`);
const linhas = r.getRowObjects().map((o) => [o.nome, o.cat, o.conf, o.lat, o.lon, o.rua, o.cidade, o.cep]);
writeFileSync(ARQUIVO, JSON.stringify({ fonte: 'Overture Maps Places', release: RELEASE, colunas: ['nome', 'categoria', 'confianca', 'lat', 'lon', 'endereco', 'cidade', 'cep'], linhas }));
console.log(`${linhas.length} estabelecimentos de saúde do RJ gravados em ${ARQUIVO} (release ${RELEASE})`);
