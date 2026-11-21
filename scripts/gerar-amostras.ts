// Gera as amostras do plano B que dependem do banco: o resumo do CNES e o panorama do mapa.
// São dados reais (vindos da carga do CNES e do IBGE), só agregados e coordenadas das unidades, sem nada pessoal.
// Rodar depois de cada carga: npm run amostras:gerar
import './lib/env.js';
import { writeFileSync } from 'node:fs';
import { fecharPool, consultar } from '../server/db.js';
import { obterPanorama, obterResumo } from '../server/panorama.js';
import { obterTodasFichas } from '../server/unidades.js';
import { obterBairros } from '../server/bairros.js';

const [carga] = await consultar<{ data: string }>(
  `select to_char(arquivo_modificado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as data
   from cargas where fonte = 'cnes' and is_teste = false order by coletado_em desc limit 1`,
);
if (!carga?.data) {
  console.error('Nenhuma carga real do CNES com data de arquivo no banco. Rode antes: npm run carga:cnes -- --baixar');
  await fecharPool();
  process.exit(1);
}
const resumo = await obterResumo(false);
const panorama = await obterPanorama(false);
const cabecalho = { fonte: 'CNES (dadosabertos.saude.gov.br) e IBGE, gerado do banco por scripts/gerar-amostras.ts', atualizado_em: carga.data };
writeFileSync('data/amostra/cnes_resumo_rj.json', JSON.stringify({ ...cabecalho, ...resumo }, null, 1));
writeFileSync('data/amostra/panorama_rj.json', JSON.stringify({ ...cabecalho, ...panorama }));
// Fichas das unidades (dados públicos dos estabelecimentos, sem razão social, CNPJ nem e-mail).
const fichas = await obterTodasFichas();
writeFileSync('data/amostra/unidades_rj.json', JSON.stringify({ ...cabecalho, dados: fichas }));
// Bairros para a busca (nome, município, ponto médio das unidades e quantidade).
const bairros = await obterBairros();
writeFileSync('data/amostra/bairros_rj.json', JSON.stringify({ ...cabecalho, dados: bairros }));
console.log(`Amostras geradas: ${bairros.length} bairros, resumo (${resumo.total} unidades), panorama (${panorama.municipios.length} municípios, ${panorama.pontos.length} pontos) e ${fichas.length} fichas. Dados de ${carga.data}.`);
await fecharPool();
