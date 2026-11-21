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
  | { acao: 'duvidoso'; distancia: number }
  | { acao: 'sem_resposta' };

/** Distância máxima entre o endereço achado e o bairro do cadastro para o endereço ser aceito. */
export const LIMITE_BAIRRO_KM = 2.5;

export type Contexto = {
  /** bairro escrito no cadastro */
  bairro: string | null;
  municipio?: string;
  /** onde o OpenStreetMap diz que fica esse bairro (lugares, não ruas) */
  lugaresDoBairro?: Achado[];
};

/** O achado cita o bairro do cadastro? Um trecho inteiro do nome (fora a rua e o município) tem de aparecer no bairro.
 *  O CNES corta e junta nomes ("COCOTA ILHA DO GOVER"), por isso o teste é "o trecho está contido no bairro". */
export function citaBairro(achado: Achado, bairro: string | null, municipio = ''): boolean {
  const b = ` ${nomeBusca(bairro ?? '')} `;
  const cidade = nomeBusca(municipio);
  return achado.nome
    .split(',')
    .slice(1)
    .map((p) => nomeBusca(p))
    .some((p) => p.length >= 5 && p !== cidade && b.includes(` ${p} `));
}

/** Regra: perto do endereço → mantém. Longe → só move se o endereço achado ficar no bairro do cadastro
 *  (prova independente). Ruas com o mesmo nome existem em vários bairros; sem a prova, mover poderia estragar um pin certo. */
export function decidir(ponto: { lat: number; lon: number } | null, achados: Achado[], contexto: Contexto, noMunicipio: (lat: number, lon: number) => boolean): Decisao {
  const validos = achados.filter((a) => noMunicipio(a.lat, a.lon));
  if (!validos.length) return { acao: 'sem_resposta' };
  const distancia = ponto ? Math.min(...validos.map((a) => distanciaAteCaixa(ponto.lat, ponto.lon, a))) : null;
  if (distancia != null && distancia <= LIMITE_KM) return { acao: 'manter', distancia };
  const lugares = (contexto.lugaresDoBairro ?? []).filter((l) => (l.classe === 'place' || l.classe === 'boundary') && noMunicipio(l.lat, l.lon));
  const ateOBairro = (a: Achado) => Math.min(...lugares.map((l) => distanciaAteCaixa(a.lat, a.lon, l)));
  const confirmado = lugares.length
    ? validos.filter((a) => ateOBairro(a) <= LIMITE_BAIRRO_KM).sort((a, b) => ateOBairro(a) - ateOBairro(b))[0]
    : validos.find((a) => citaBairro(a, contexto.bairro, contexto.municipio));
  if (confirmado) return { acao: 'mover', lat: confirmado.lat, lon: confirmado.lon, distancia };
  if (distancia == null) return { acao: 'mover', lat: validos[0].lat, lon: validos[0].lon, distancia };
  return { acao: 'duvidoso', distancia };
}
