// Lista de bairros (da /api/bairros), buscada uma vez só e guardada em memória, como a de municípios.
// O bairro vem do cadastro de cada unidade no CNES; o ponto é a média das unidades daquele bairro.
import { rotaApi } from './teste';

export type BairroLista = { nome: string; municipio_id: number; lat: number; lon: number; unidades: number };

let promessa: Promise<BairroLista[]> | null = null;

export function carregarBairros(): Promise<BairroLista[]> {
  promessa ??= fetch(rotaApi('/api/bairros'))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((d: { dados: [string, number, number, number, number][] }) => d.dados.map(([nome, municipio_id, lat, lon, unidades]) => ({ nome, municipio_id, lat, lon, unidades })))
    .catch((e) => {
      promessa = null; // deixa tentar de novo depois
      throw e;
    });
  return promessa;
}
