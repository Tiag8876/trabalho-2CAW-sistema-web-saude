// Consultas das unidades para o mapa de verdade (Leaflet):
// - obterPontosMapa: todas as unidades com localização, só o necessário para desenhar (leve);
// - obterUnidade: a ficha completa de uma unidade, buscada quando a pessoa clica nela.
// Usadas pela API e pelo gerador das amostras do plano B (mesmo formato nos dois).
import { nomeBusca } from '../shared/texto.js';
import { consultar } from './db.js';

// Categoria do app: maternidade é a regra derivada (hospital com centro obstétrico ou "maternidade" no nome).
const CATEGORIA_SQL = `case when u.eh_maternidade then 'maternidade' else t.categoria end`;

export const CAMPOS_PONTO = ['cnes', 'nome', 'lat', 'lon', 'categoria', 'municipio_id', 'atende_sus', 'bairro', 'nivel'] as const;
/** atende_sus: 1 = declara atendimento ambulatorial pelo SUS no CNES, 0 = não. */
/** bairro: o texto do cadastro do CNES já normalizado (nomeBusca), para a lista do bairro mostrar primeiro quem é do bairro. */
/** nivel: 0 = geral com atendimento 24 horas, 1 = geral, 2 = especializado (psiquiátrico, dermatologia...). Ordena os hospitais. */
export type PontoMapa = [string, string, number, number, string, number, 0 | 1, string, 0 | 1 | 2];
// Hospital "geral" no CNES que pelo nome é de uma especialidade só (dermatologia, infectologia, retaguarda...).
const ESPECIALIDADE = /(dermatolog|psiquiatr|saude mental|oncolog|cancer|\binca\b|ortoped|cardiolog|oftalm|infectolog|reabilit|hansen|tisiolog|tuberculos|paliativ|transplant|geriatr|retaguarda|longa permanencia|clinica de repouso|sanatorio)/;
export function nivelDoTipo(tipoId: number | null, descricaoTipo: string, turno: string | null, nome = ''): 0 | 1 | 2 {
  if (tipoId === 7 || tipoId === 21 || /ESPECIALIZADO/.test(descricaoTipo) || ESPECIALIDADE.test(nomeBusca(nome))) return 2;
  return /24 HORAS/.test(turno ?? '') ? 0 : 1;
}

export async function obterPontosMapa(incluirTeste: boolean): Promise<PontoMapa[]> {
  const linhas = await consultar<{ cnes: string; nome: string; lat: number; lon: number; categoria: string; municipio_id: number; atende_sus: boolean; bairro: string | null; tipo_id: number; turno: string | null }>(
    `select u.cnes, u.nome, u.atende_sus, u.bairro, u.tipo_id, u.turno, round(u.lat::numeric, 5)::float as lat, round(u.lon::numeric, 5)::float as lon,
            ${CATEGORIA_SQL} as categoria, u.municipio_id
     from unidades u join tipos_unidade t on t.id = u.tipo_id
     where u.tem_localizacao and (u.is_teste = false or $1)
     order by u.cnes`,
    [incluirTeste],
  );
  return linhas.map((l) => [l.cnes, l.nome, l.lat, l.lon, l.categoria, l.municipio_id, l.atende_sus ? 1 : 0, nomeBusca(l.bairro ?? ''), nivelDoTipo(l.tipo_id, '', l.turno, l.nome)]);
}

export type FichaUnidade = {
  cnes: string;
  nome: string;
  categoria: string;
  tipo: string;
  municipio: string;
  municipio_id: number;
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  cep: string | null;
  telefone: string | null;
  turno: string | null;
  lat: number | null;
  lon: number | null;
  atende_sus: boolean;
  natureza_publica: boolean;
  st_ambulatorial: boolean;
  st_hospitalar: boolean;
  st_centro_cirurgico: boolean;
  st_centro_obstetrico: boolean;
  st_neonatal: boolean;
  is_teste: boolean;
  /** 'cnes' = ponto do cadastro; 'endereco' = pin corrigido pelo endereço (aproximado). */
  localizacao_origem: 'cnes' | 'endereco' | 'estabelecimento' | 'overture' | 'cnefe';
  /** endereço que acompanha o lugar escolhido como pin na Overture Maps (só quando o pin veio de lá) */
  rua_mapa: string | null;
  cep_mapa: string | null;
};

const SELECT_FICHA = `select u.cnes, u.nome, ${CATEGORIA_SQL} as categoria, t.descricao as tipo, m.nome as municipio, u.municipio_id,
        u.logradouro, u.numero, u.bairro, u.cep, u.telefone, u.turno, u.lat, u.lon, u.atende_sus, u.natureza_publica,
        u.st_ambulatorial, u.st_hospitalar, u.st_centro_cirurgico, u.st_centro_obstetrico, u.st_neonatal, u.is_teste,
        -- lido pelo JSON da linha para a consulta funcionar também num banco que ainda não recebeu a migration 004
        coalesce(to_jsonb(u)->>'localizacao_origem', 'cnes') as localizacao_origem,
        to_jsonb(u)->>'rua_mapa' as rua_mapa, to_jsonb(u)->>'cep_mapa' as cep_mapa
   from unidades u join tipos_unidade t on t.id = u.tipo_id join municipios m on m.id = u.municipio_id`;

export async function obterUnidade(cnes: string, incluirTeste: boolean): Promise<FichaUnidade | null> {
  const [u] = await consultar<FichaUnidade>(`${SELECT_FICHA} where u.cnes = $1 and (u.is_teste = false or $2)`, [cnes, incluirTeste]);
  return u ?? null;
}

/** Todas as fichas reais (só para gerar a amostra do plano B). */
export async function obterTodasFichas(): Promise<FichaUnidade[]> {
  return consultar<FichaUnidade>(`${SELECT_FICHA} where u.is_teste = false order by u.cnes`);
}
