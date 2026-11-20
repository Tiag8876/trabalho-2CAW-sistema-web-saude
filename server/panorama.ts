// Consultas da tela inicial: o resumo (totais por tipo de unidade) e o panorama (mapa do estado com
// o contorno de cada município e a posição de cada unidade). Usadas pela API e pelo gerador das amostras
// do plano B (scripts/gerar-amostras.ts), para que as duas saídas tenham exatamente o mesmo formato.
import { consultar } from './db.js';

export const CATEGORIAS_PONTO = ['ubs', 'upa', 'hospital', 'caps', 'maternidade', 'policlinica'] as const;
export type CategoriaPonto = (typeof CATEGORIAS_PONTO)[number];

// Categoria de cada unidade no app: maternidade é a regra derivada (hospital com centro obstétrico ou o nome).
const CATEGORIA_SQL = `case when u.eh_maternidade then 'maternidade' else t.categoria end`;

export type Resumo = {
  total: number;
  municipios: number;
  com_unidade: number;
  por_categoria: Record<CategoriaPonto, number>;
  atende_sus: number;
  abertas_24h: number;
  sem_localizacao: number;
};

export async function obterResumo(incluirTeste: boolean): Promise<Resumo> {
  const [geral] = await consultar<Omit<Resumo, 'por_categoria'>>(
    `select count(*)::int as total,
            (select count(*)::int from municipios where is_teste = false or $1) as municipios,
            count(distinct u.municipio_id)::int as com_unidade,
            count(*) filter (where u.atende_sus)::int as atende_sus,
            count(*) filter (where u.turno ilike '%24 HORAS%')::int as abertas_24h,
            count(*) filter (where not u.tem_localizacao)::int as sem_localizacao
     from unidades u where u.is_teste = false or $1`,
    [incluirTeste],
  );
  const linhas = await consultar<{ categoria: CategoriaPonto; n: number }>(
    `select ${CATEGORIA_SQL} as categoria, count(*)::int as n
     from unidades u join tipos_unidade t on t.id = u.tipo_id
     where u.is_teste = false or $1 group by 1`,
    [incluirTeste],
  );
  const por_categoria = Object.fromEntries(CATEGORIAS_PONTO.map((c) => [c, 0])) as Record<CategoriaPonto, number>;
  for (const l of linhas) por_categoria[l.categoria] = l.n;
  return { ...geral, por_categoria };
}

export type MunicipioPanorama = {
  id: number;
  nome: string;
  populacao: number | null;
  unidades: number;
  por_categoria: Partial<Record<CategoriaPonto, number>>;
  geometria: { type: string; coordinates: unknown } | null;
  is_teste: boolean;
};
export type Panorama = {
  categorias: readonly CategoriaPonto[];
  municipios: MunicipioPanorama[];
  /** [longitude, latitude, índice da categoria em `categorias`] de cada unidade com localização. */
  pontos: [number, number, number][];
};

// 3 casas decimais (cerca de 110 m) bastam para desenhar o estado inteiro numa tela.
function arredondar(c: unknown): unknown {
  return Array.isArray(c) ? c.map(arredondar) : typeof c === 'number' ? Math.round(c * 1e3) / 1e3 : c;
}

export async function obterPanorama(incluirTeste: boolean): Promise<Panorama> {
  const municipios = await consultar<MunicipioPanorama>(
    `select m.id, m.nome, m.populacao, mm.geometria, m.is_teste,
            coalesce(c.total, 0)::int as unidades, coalesce(c.por_categoria, '{}'::jsonb) as por_categoria
     from municipios m
     left join malhas_municipio mm on mm.municipio_id = m.id
     left join (
       select municipio_id, sum(n) as total, jsonb_object_agg(categoria, n) as por_categoria
       from (select u.municipio_id, ${CATEGORIA_SQL} as categoria, count(*)::int as n
             from unidades u join tipos_unidade t on t.id = u.tipo_id
             where u.is_teste = false or $1 group by 1, 2) x
       group by municipio_id
     ) c on c.municipio_id = m.id
     where m.is_teste = false or $1
     order by m.nome`,
    [incluirTeste],
  );
  const linhas = await consultar<{ lon: number; lat: number; categoria: CategoriaPonto }>(
    `select round(u.lon::numeric, 4)::float as lon, round(u.lat::numeric, 4)::float as lat, ${CATEGORIA_SQL} as categoria
     from unidades u join tipos_unidade t on t.id = u.tipo_id
     where u.tem_localizacao and (u.is_teste = false or $1)
     order by u.cnes`,
    [incluirTeste],
  );
  return {
    categorias: CATEGORIAS_PONTO,
    municipios: municipios.map((m) => ({ ...m, geometria: m.geometria && { type: m.geometria.type, coordinates: arredondar(m.geometria.coordinates) } })),
    pontos: linhas.map((p) => [p.lon, p.lat, CATEGORIAS_PONTO.indexOf(p.categoria)]),
  };
}
