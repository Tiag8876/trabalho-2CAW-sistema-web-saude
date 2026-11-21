// Regra que decide se o pin de uma unidade fica onde o CNES diz ou vai para o ponto do endereço (funções puras, testadas).
// Ideia: se o ponto do CNES está perto da rua do endereço, está certo. Se está longe de todas as ruas achadas, está errado.
import { distanciaKm } from '../../src/util/distancia.js';
import { nomeBusca } from '../../shared/texto.js';
import type { Achado } from './geocode.js';

/** Distância tolerada entre o ponto do CNES e a rua do endereço. Acima disso o pin é movido. */
export const LIMITE_KM = 1;

type Anel = [number, number][]; // [lon, lat]
export type Malha = { type: 'Polygon'; coordinates: Anel[] } | { type: 'MultiPolygon'; coordinates: Anel[][] };

function dentroDoAnel(anel: Anel, lat: number, lon: number): boolean {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** O ponto cai dentro do contorno do município (malha do IBGE)? Buracos do polígono contam como fora. */
export function dentroDaMalha(malha: Malha, lat: number, lon: number): boolean {
  const poligonos = malha.type === 'Polygon' ? [malha.coordinates] : malha.coordinates;
  return poligonos.some(([externo, ...buracos]) => dentroDoAnel(externo, lat, lon) && !buracos.some((b) => dentroDoAnel(b, lat, lon)));
}

/** Distância do ponto até a "caixa" que envolve o achado (zero se o ponto está dentro dela). */
export function distanciaAteCaixa(lat: number, lon: number, a: Achado): number {
  const [sul, norte, oeste, leste] = a.caixa;
  return distanciaKm(lat, lon, Math.min(Math.max(lat, sul), norte), Math.min(Math.max(lon, oeste), leste));
}

export type Decisao =
  | { acao: 'manter'; distancia: number }
  | { acao: 'mover'; lat: number; lon: number; distancia: number | null }
  | { acao: 'sem_resposta' };

export function decidir(ponto: { lat: number; lon: number } | null, achados: Achado[], bairro: string | null, noMunicipio: (lat: number, lon: number) => boolean): Decisao {
  const validos = achados.filter((a) => noMunicipio(a.lat, a.lon));
  if (!validos.length) return { acao: 'sem_resposta' };
  const distancia = ponto ? Math.min(...validos.map((a) => distanciaAteCaixa(ponto.lat, ponto.lon, a))) : null;
  if (distancia != null && distancia <= LIMITE_KM) return { acao: 'manter', distancia };
  // Ruas compridas aparecem em vários trechos: prefere o trecho que cita o bairro do cadastro.
  const b = bairro ? nomeBusca(bairro) : '';
  const escolhido = (b && validos.find((a) => nomeBusca(a.nome).includes(b))) || validos[0];
  return { acao: 'mover', lat: escolhido.lat, lon: escolhido.lon, distancia };
}
