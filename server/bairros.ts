// Lista de bairros para a busca: sai do campo "bairro" que cada unidade tem no CNES (não existe lista oficial de bairros no IBGE).
// O ponto do bairro é a média das posições das unidades dele. É um dado derivado: serve para levar o mapa até a região.
import { consultar } from './db.js';

/** [nome, id do município, lat, lon, quantidade de unidades] */
export type BairroLista = [string, number, number, number, number];
export const CAMPOS_BAIRRO = ['nome', 'municipio_id', 'lat', 'lon', 'unidades'] as const;

export async function obterBairros(): Promise<BairroLista[]> {
  const linhas = await consultar<{ nome: string; municipio_id: number; lat: number; lon: number; n: number }>(
    `select initcap(lower(min(trim(bairro)))) as nome, municipio_id,
            round(avg(lat)::numeric, 5)::float8 as lat, round(avg(lon)::numeric, 5)::float8 as lon, count(*)::int as n
     from unidades
     where is_teste = false and tem_localizacao and bairro is not null and length(trim(bairro)) >= 3
     group by municipio_id, upper(trim(bairro))
     order by municipio_id, 1`,
  );
  return linhas.map((b) => [b.nome, b.municipio_id, b.lat, b.lon, b.n]);
}

type Geometria = { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown };
const KM_POR_GRAU = 111;

/** Contorno do bairro no OpenStreetMap (Nominatim), para destacar o bairro no mapa. Fonte de apoio, não governamental.
 *  Só aceita um polígono de bairro que fique junto do ponto de referência (as unidades daquele bairro): evita bairro de mesmo nome em outra cidade. */
export async function contornoDoBairro(nome: string, municipio: string, lat: number, lon: number): Promise<Geometria | null> {
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
    format: 'jsonv2', limit: '6', countrycodes: 'br', polygon_geojson: '1', polygon_threshold: '0.0002', q: `${nome}, ${municipio}, RJ`,
  })}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: 'application/json', 'user-agent': 'mapa-saude-academico/1.0' } });
  if (!r.ok) return null;
  const lista = (await r.json()) as { category: string; boundingbox: string[]; geojson?: Geometria }[];
  for (const a of lista) {
    if (a.category !== 'boundary' && a.category !== 'place') continue;
    if (a.geojson?.type !== 'Polygon' && a.geojson?.type !== 'MultiPolygon') continue;
    const [sul, norte, oeste, leste] = a.boundingbox.map(Number);
    const tamanho = Math.max(norte - sul, leste - oeste) * KM_POR_GRAU;
    // Distância (aproximada, em km) do ponto de referência até a caixa do polígono.
    const fora = Math.hypot(Math.max(sul - lat, 0, lat - norte), Math.max(oeste - lon, 0, lon - leste)) * KM_POR_GRAU;
    if (fora <= 3 && tamanho <= 40) return a.geojson;
  }
  return null;
}
