// Lista dos 92 municípios (da /api/municipios), buscada uma vez só e guardada em memória.
// A busca da tela inicial filtra essa lista no próprio navegador, com a mesma regra de texto da API.
import { rotaApi } from './teste';

export type MunicipioLista = { id: number; nome: string; lat: number | null; lon: number | null; populacao: number | null; is_teste?: boolean };

let promessa: Promise<MunicipioLista[]> | null = null;

export function carregarMunicipios(): Promise<MunicipioLista[]> {
  promessa ??= fetch(rotaApi('/api/municipios'))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((d: { dados: MunicipioLista[] }) => d.dados)
    .catch((e) => {
      promessa = null; // deixa tentar de novo depois
      throw e;
    });
  return promessa;
}
