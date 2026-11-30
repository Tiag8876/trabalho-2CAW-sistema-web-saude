// Baixa o CNEFE do Censo 2022 do RJ (IBGE, ~340 MB) e separa só os estabelecimentos de saúde (espécie 5), com endereço e coordenada.
// Grava data/bruto/cnefe/saude_rj.json (fora do GitHub, como o CSV do CNES). Uso: npm run carga:cnefe [-- --baixar]
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export const URL_CNEFE = 'https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/33_RJ.zip';
const PASTA = 'data/bruto/cnefe';
const ZIP = `${PASTA}/33_RJ.zip`;
const SAIDA = `${PASTA}/saude_rj.json`;

mkdirSync(PASTA, { recursive: true });
if (process.argv.includes('--baixar') || !existsSync(ZIP)) {
  const r = await fetch(URL_CNEFE);
  if (!r.ok || !r.body) throw new Error(`IBGE respondeu ${r.status}`);
  await pipeline(Readable.fromWeb(r.body as never), createWriteStream(ZIP));
}
// Lê o CSV de dentro do zip em fluxo (1,4 GB descompactado), linha a linha.
const unzip = spawn('unzip', ['-p', ZIP]);
const linhas = createInterface({ input: unzip.stdout });
let cab: string[] | null = null;
const saida: unknown[] = [];
for await (const l of linhas) {
  const c = l.split(';');
  if (!cab) { cab = c; continue; }
  const v = (k: string) => c[cab!.indexOf(k)] ?? '';
  if (v('COD_ESPECIE') !== '5') continue; // 5 = estabelecimento de saúde
  saida.push([+v('COD_MUNICIPIO'), v('CEP'), v('DSC_LOCALIDADE'), [v('NOM_TIPO_SEGLOGR'), v('NOM_TITULO_SEGLOGR'), v('NOM_SEGLOGR')].filter(Boolean).join(' '), +v('NUM_ENDERECO') || 0, +v('LATITUDE'), +v('LONGITUDE'), +v('NV_GEO_COORD'), v('DSC_ESTABELECIMENTO')]);
}
writeFileSync(SAIDA, JSON.stringify({ fonte: 'IBGE – CNEFE, Censo Demográfico 2022', url: URL_CNEFE, colunas: ['municipio', 'cep', 'localidade', 'rua', 'numero', 'lat', 'lon', 'nivel_coordenada', 'nome'], linhas: saida }));
console.log(`${saida.length} estabelecimentos de saúde do CNEFE gravados em ${SAIDA}`);
