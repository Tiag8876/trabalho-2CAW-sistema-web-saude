// Carga do CNES (estabelecimentos de saúde, nível C) para a tabela unidades.
// Lê o CSV de dentro do zip em fluxo (sem descompactar no disco), mantém só RJ, ativos e tipos de interesse,
// descarta colunas pessoais (razão social, CNPJ, e-mail) e grava tudo numa transação. Rodar de novo substitui.
// Uso: npm run carga:cnes            -> usa data/bruto/cnes_estabelecimentos_csv.zip
//      npm run carga:cnes -- --baixar -> baixa o arquivo atual antes
// Nunca rodar dentro de uma função da Vercel: é um script da máquina de desenvolvimento.
import './lib/env.js';
import { createWriteStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import yauzl from 'yauzl';
import { parse } from 'csv-parse';
import { obterPool, fecharPool } from '../server/db.js';
import { garantirTiposReais } from './lib/tipos.js';
import {
  categoriaDoTipo,
  coordenada,
  ehMaternidade,
  flag,
  naturezaPublica,
  acessoRestrito,
  foraDoMapa,
  nomeBusca,
  nomeProprio,
  textoOuNulo,
} from './lib/normalizar.js';

const URL_CNES = 'https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip';
const ARQUIVO = 'data/bruto/cnes_estabelecimentos_csv.zip';
const META = 'data/bruto/cnes_estabelecimentos_csv.meta.json';

// 1) Baixar o zip (opcional) e guardar a data de modificação informada pelo servidor.
if (process.argv.includes('--baixar') || !existsSync(ARQUIVO)) {
  mkdirSync('data/bruto', { recursive: true });
  console.log(`Baixando ${URL_CNES} ...`);
  const r = await fetch(URL_CNES);
  if (!r.ok || !r.body) throw new Error(`Download falhou: HTTP ${r.status}`);
  await pipeline(Readable.fromWeb(r.body as any), createWriteStream(ARQUIVO));
  writeFileSync(META, JSON.stringify({ url: URL_CNES, lastModified: r.headers.get('last-modified'), baixadoEm: new Date().toISOString() }));
}
const meta = existsSync(META) ? JSON.parse(readFileSync(META, 'utf8')) : { lastModified: statSync(ARQUIVO).mtime.toUTCString() };
const modificadoEm = meta.lastModified ? new Date(meta.lastModified) : null;

// 2) Abrir o CSV de dentro do zip como um fluxo de texto.
function abrirCsv(): Promise<NodeJS.ReadableStream> {
  return new Promise((ok, erro) => {
    yauzl.open(ARQUIVO, { lazyEntries: true }, (e, zip) => {
      if (e || !zip) return erro(e);
      zip.readEntry();
      zip.on('entry', (entrada) => {
        if (!entrada.fileName.endsWith('.csv')) return zip.readEntry();
        zip.openReadStream(entrada, (e2, fluxo) => {
          if (e2 || !fluxo) return erro(e2);
          // setEncoding('utf8') decodifica sem quebrar: bytes inválidos viram o caractere U+FFFD.
          fluxo.setEncoding('utf8');
          ok(fluxo);
        });
      });
    });
  });
}

const pool = obterPool();

// Municípios já carregados pelo IBGE: código de 6 dígitos (CNES) -> código de 7 dígitos (IBGE).
const municipios = await pool.query<{ id: number }>('select id from municipios where is_teste = false');
if (municipios.rowCount === 0) throw new Error('Rode antes: npm run carga:ibge');
const muni7 = new Map(municipios.rows.map((m) => [String(m.id).slice(0, 6), m.id]));

type Linha = unknown[];
const linhas: Linha[] = [];
let lidas = 0;
let doRj = 0;
let semCoordenadas = 0;
let semMunicipio = 0;
let foraDoSus = 0;
let restritas = 0;

// 3) Ler e filtrar linha a linha.
const parser = (await abrirCsv()).pipe(parse({ delimiter: ';', columns: true, relax_quotes: true, relax_column_count: true }));
for await (const r of parser as AsyncIterable<Record<string, string>>) {
  lidas++;
  if (r.CO_UF !== '33') continue;
  doRj++;
  if ((r.CO_MOTIVO_DESAB ?? '').trim()) continue; // desativado
  const tipo = (r.TP_UNIDADE ?? '').trim();
  if (!categoriaDoTipo(tipo)) continue; // fora dos tipos de interesse (inclui consultórios em nome de pessoa)
  // Só a rede do SUS: unidade pública (natureza jurídica 1xxx) ou privada/filantrópica que declara atender pelo SUS.
  // Estabelecimento privado sem atendimento SUS fica de fora da base.
  const publica = naturezaPublica(r.CO_NATUREZA_JUR ?? '');
  const atendeSus = (r.CO_AMBULATORIAL_SUS ?? '').trim() === 'SIM';
  if (!publica && !atendeSus) {
    foraDoSus++;
    continue;
  }
  // Pública, mas de acesso fechado (militares, polícia, bombeiros, presídios): não é porta do SUS para o cidadão.
  if (acessoRestrito(r.NO_FANTASIA ?? '') || foraDoMapa(r.NO_FANTASIA ?? '')) {
    restritas++;
    continue;
  }
  const municipioId = muni7.get((r.CO_IBGE ?? '').trim());
  if (!municipioId) {
    semMunicipio++;
    continue;
  }
  const nomeBruto = textoOuNulo(r.NO_FANTASIA) ?? 'Unidade sem nome';
  const ponto = coordenada(r.NU_LATITUDE, r.NU_LONGITUDE);
  if (!ponto) semCoordenadas++;
  const obstetrico = flag(r.ST_CENTRO_OBSTETRICO);
  linhas.push([
    r.CO_CNES.trim(),
    nomeProprio(nomeBruto),
    nomeBusca(nomeBruto),
    Number(tipo),
    municipioId,
    textoOuNulo(r.NO_LOGRADOURO),
    textoOuNulo(r.NU_ENDERECO),
    textoOuNulo(r.NO_BAIRRO),
    textoOuNulo(r.CO_CEP),
    textoOuNulo(r.NU_TELEFONE),
    ponto?.lat ?? null,
    ponto?.lon ?? null,
    ponto !== null,
    textoOuNulo(r.DS_TURNO_ATENDIMENTO),
    (r.CO_AMBULATORIAL_SUS ?? '').trim() === 'SIM',
    naturezaPublica(r.CO_NATUREZA_JUR ?? ''),
    flag(r.ST_ATEND_AMBULATORIAL),
    flag(r.ST_ATEND_HOSPITALAR),
    flag(r.ST_CENTRO_CIRURGICO),
    obstetrico,
    flag(r.ST_CENTRO_NEONATAL),
    ehMaternidade(tipo, obstetrico, nomeBruto),
  ]);
}

// 4) Gravar numa transação: ou entra tudo, ou nada muda.
const COLUNAS = [
  'cnes', 'nome', 'nome_busca', 'tipo_id', 'municipio_id', 'logradouro', 'numero', 'bairro', 'cep', 'telefone',
  'lat', 'lon', 'tem_localizacao', 'turno', 'atende_sus', 'natureza_publica', 'st_ambulatorial', 'st_hospitalar',
  'st_centro_cirurgico', 'st_centro_obstetrico', 'st_neonatal', 'eh_maternidade',
];
const cliente = await pool.connect();
try {
  await cliente.query('begin');
  await garantirTiposReais(cliente);
  const { rows } = await cliente.query<{ id: number }>(
    `insert into cargas (fonte, url, arquivo_modificado_em, linhas_lidas, linhas_gravadas, sem_coordenadas)
     values ('cnes', $1, $2, $3, $4, $5) returning id`,
    [URL_CNES, modificadoEm, lidas, linhas.length, semCoordenadas],
  );
  const cargaId = rows[0].id;
  await cliente.query('delete from unidades where is_teste = false');
  const LOTE = 500;
  for (let i = 0; i < linhas.length; i += LOTE) {
    const lote = linhas.slice(i, i + LOTE);
    const params: unknown[] = [];
    const valores = lote.map((linha) => {
      const marcadores = [...linha, cargaId].map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${marcadores.join(',')})`;
    });
    await cliente.query(`insert into unidades (${COLUNAS.join(',')}, carga_id) values ${valores.join(',')}`, params);
  }
  // Histórico: quantas unidades cada município tem em cada categoria nesta carga (inclusive zero).
  // Maternidade é contada à parte porque é uma regra derivada (também conta como hospital).
  await cliente.query(
    `insert into contagens_carga (carga_id, municipio_id, categoria, quantidade)
     select $1, m.id, c.categoria,
            count(u.id) filter (where (c.categoria = 'maternidade' and u.eh_maternidade)
                                   or (c.categoria <> 'maternidade' and t.categoria = c.categoria))
     from municipios m
     cross join (values ('ubs'), ('upa'), ('hospital'), ('caps'), ('policlinica'), ('maternidade')) as c(categoria)
     left join unidades u on u.municipio_id = m.id and u.is_teste = false
     left join tipos_unidade t on t.id = u.tipo_id
     where m.is_teste = false
     group by m.id, c.categoria`,
    [cargaId],
  );
  await cliente.query('commit');
} catch (e) {
  await cliente.query('rollback');
  throw e;
} finally {
  cliente.release();
  await fecharPool();
}

console.log(
  `CNES: ${lidas} linhas lidas, ${doRj} do RJ, ${linhas.length} unidades gravadas, ` +
    `${foraDoSus} privadas sem SUS descartadas, ${restritas} de acesso fechado (militares, polícia, presídios) ou que não atendem o público descartadas, ${semCoordenadas} sem localização no mapa, ${semMunicipio} sem município. Arquivo de ${modificadoEm?.toISOString() ?? '?'}`,
);
