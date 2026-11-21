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
