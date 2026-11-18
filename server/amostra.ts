// Plano B: dados reais das amostras de data/amostra/, usados quando o banco não responde.
// Importar como JSON (em vez de ler com fs) garante que os arquivos entrem no pacote da função na Vercel.
import municipiosIbge from '../data/amostra/ibge_municipios_rj.json' with { type: 'json' };
import centroides from '../data/amostra/ibge_malha_metadados_rj_municipios.json' with { type: 'json' };
import censo from '../data/amostra/ibge_populacao_censo2022_rj.json' with { type: 'json' };

export const DATA_AMOSTRA = '2026-11-18';

export type Municipio = { id: number; nome: string; lat: number | null; lon: number | null; populacao: number | null };

// Mesma regra da carga: minúsculas e sem acento.
export function paraBusca(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const centroPor = new Map(centroides.map((c) => [Number(c.id), c.centroide]));
const popPor = new Map(censo[0].resultados[0].series.map((s) => [Number(s.localidade.id), Number(s.serie['2022'])]));

export const municipiosAmostra: Municipio[] = municipiosIbge.map((m) => ({
  id: m.id,
  nome: m.nome,
  lat: centroPor.get(m.id)?.latitude ?? null,
  lon: centroPor.get(m.id)?.longitude ?? null,
  populacao: popPor.get(m.id) ?? null,
}));
