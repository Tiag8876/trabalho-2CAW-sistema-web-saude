// Plano B: dados reais das amostras de data/amostra/, usados quando o banco não responde.
// Importar como JSON (em vez de ler com fs) garante que os arquivos entrem no pacote da função na Vercel.
import municipiosIbge from '../data/amostra/ibge_municipios_rj.json' with { type: 'json' };
import centroides from '../data/amostra/ibge_malha_metadados_rj_municipios.json' with { type: 'json' };
import censo from '../data/amostra/ibge_populacao_censo2022_rj.json' with { type: 'json' };
import resumoCnes from '../data/amostra/cnes_resumo_rj.json' with { type: 'json' };
import panoramaRj from '../data/amostra/panorama_rj.json' with { type: 'json' };
import unidadesRj from '../data/amostra/unidades_rj.json' with { type: 'json' };
import bairrosRj from '../data/amostra/bairros_rj.json' with { type: 'json' };

/** Fichas reais de todas as unidades (geradas do banco por scripts/gerar-amostras.ts). */
export const unidadesAmostra = unidadesRj;
export const bairrosAmostra = bairrosRj;

// Resumo e panorama gerados do banco real por scripts/gerar-amostras.ts.
export const resumoAmostra = resumoCnes;
export const panoramaAmostra = panoramaRj;

/** Dia em que as amostras foram coletadas (ver data/amostra/README.md). */
export const DATA_AMOSTRA = '2026-11-18';

export type Municipio = {
  id: number;
  nome: string;
  lat: number | null;
  lon: number | null;
  populacao: number | null;
  is_teste: boolean;
};

const centroPor = new Map(centroides.map((c) => [Number(c.id), c.centroide]));
const popPor = new Map(censo[0].resultados[0].series.map((s) => [Number(s.localidade.id), Number(s.serie['2022'])]));

export const municipiosAmostra: Municipio[] = municipiosIbge.map((m) => ({
  id: m.id,
  nome: m.nome,
  lat: centroPor.get(m.id)?.latitude ?? null,
  lon: centroPor.get(m.id)?.longitude ?? null,
  populacao: popPor.get(m.id) ?? null,
  is_teste: false, // amostra é dado real
}));
