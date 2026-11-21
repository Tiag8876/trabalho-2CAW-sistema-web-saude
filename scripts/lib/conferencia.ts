// Regra que decide se o pin de uma unidade fica onde o CNES diz ou vai para o ponto do endereço (funções puras, testadas).
// Ideia: se o ponto do CNES está perto da rua do endereço, está certo. Se está longe de todas as ruas achadas, está errado.
import { distanciaKm } from '../../src/util/distancia.js';
import { nomeBusca } from '../../shared/texto.js';
import { semTipoDeVia, type Achado } from './geocode.js';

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
  | { acao: 'mover'; lat: number; lon: number; distancia: number | null; origem: 'endereco' | 'estabelecimento' }
  | { acao: 'duvidoso'; distancia: number }
  | { acao: 'sem_resposta' };

/** Distância máxima entre o endereço achado e o bairro do cadastro para o endereço ser aceito. */
export const LIMITE_BAIRRO_KM = 2.5;
/** O estabelecimento achado pelo nome tem de ficar até esta distância da rua do endereço. */
export const LIMITE_LOCAL_KM = 1.5;
/** Se o estabelecimento achado está a menos disso do ponto do CNES, o CNES já está certo. */
export const FOLGA_LOCAL_KM = 0.05; // 50 m (pedido do usuário: 1 km é muita coisa)
/** Um estabelecimento achado só vale se ficar até esta distância do ponto do CNES, do endereço ou do bairro. */
export const LIMITE_CNES_KM = 2;

export type Contexto = {
  /** bairro escrito no cadastro */
  bairro: string | null;
  municipio?: string;
  /** onde o OpenStreetMap diz que fica esse bairro (lugares, não ruas) */
  lugaresDoBairro?: Achado[];
  /** nome da unidade e o que o OpenStreetMap achou procurando por esse nome */
  nome?: string;
  locais?: Achado[];
  /** tipo da unidade, rua do cadastro e os estabelecimentos desse tipo achados nessa rua */
  categoria?: string;
  logradouro?: string | null;
  locaisNaRua?: Achado[];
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

// Palavras que quase toda unidade tem no nome: não servem para dizer que dois nomes são o mesmo lugar.
const COMUNS = new Set(
  'sms ses rj ap upa 24h 24 horas cf cms caps capsi ubs ubsf usf esf psf mmf unidade unidades basica saude familia clinica centro municipal estadual federal hospital policlinica posto estrategia atencao psicossocial psico social pronto atendimento socorro geral maternidade doutor doutora prefeito professor vereador padre tipo para'.split(' '),
);
export function palavrasProprias(nome: string): string[] {
  return nomeBusca(nome).split(' ').filter((p) => p.length >= 4 && !COMUNS.has(p) && !/^\d+$/.test(p));
}
const EH_SAUDE = (a: Achado) => a.classe === 'healthcare' || (a.classe === 'amenity' && ['hospital', 'clinic', 'doctors', 'social_facility', 'health_post'].includes(a.tipo));

/** O achado é um estabelecimento de saúde com o mesmo nome? Exige pelo menos metade das palavras próprias (e ao menos uma). */
export function mesmoEstabelecimento(a: Achado, nome: string): boolean {
  if (!EH_SAUDE(a)) return false;
  const minhas = palavrasProprias(nome);
  if (!minhas.length) return false;
  const dele = new Set(palavrasProprias(a.nome.split(',')[0]));
  const comuns = minhas.filter((p) => dele.has(p)).length;
  return comuns >= 1 && comuns >= minhas.length / 2;
}

// Como cada tipo costuma aparecer no nome do estabelecimento no mapa.
const CHAVES_DO_TIPO: Record<string, string[]> = {
  upa: ['upa', 'pronto atendimento', 'pronto socorro'],
  caps: ['caps', 'psicossocial'],
  hospital: ['hospital', 'instituto', 'maternidade'],
  maternidade: ['maternidade', 'hospital'],
  policlinica: ['policlinica', 'centro de especialidades'],
  ubs: ['saude', 'clinica da familia', 'ubs', 'posto', 'cms', 'esf', 'usf', 'psf'],
};

/** Estabelecimento de saúde do mesmo tipo, na rua do cadastro, sem nome próprio que contradiga o da unidade.
 *  Serve para os que estão no mapa só como "UPA" ou "CAPS", sem o nome completo. */
export function mesmoTipoNaRua(a: Achado, categoria: string, nome: string, logradouro: string | null | undefined): boolean {
  if (!EH_SAUDE(a)) return false;
  const via = nomeBusca(semTipoDeVia(logradouro ?? ''));
  const partes = a.nome.split(',').map((p) => nomeBusca(p));
  if (via.length < 5 || !partes.slice(1).some((p) => p.includes(via))) return false;
  const titulo = partes[0];
  if (!(CHAVES_DO_TIPO[categoria] ?? []).some((c) => ` ${titulo} `.includes(` ${c} `)) && !(categoria === 'hospital' && a.tipo === 'hospital')) return false;
  const dele = palavrasProprias(a.nome.split(',')[0]);
  const minhas = new Set(palavrasProprias(nome));
  return dele.length === 0 || dele.some((p) => minhas.has(p));
}

/** Regra, em ordem:
 *  1) o próprio estabelecimento achado pelo nome, se ficar perto do endereço ou no bairro do cadastro → pin vai para ele;
 *  2) ponto do CNES perto da rua do endereço → mantém;
 *  3) longe → só move para o endereço se ele ficar no bairro do cadastro (ruas de mesmo nome existem em vários bairros). */
export function decidir(ponto: { lat: number; lon: number } | null, achados: Achado[], contexto: Contexto, noMunicipio: (lat: number, lon: number) => boolean): Decisao {
  const validos = achados.filter((a) => noMunicipio(a.lat, a.lon));
  const lugares = (contexto.lugaresDoBairro ?? []).filter((l) => (l.classe === 'place' || l.classe === 'boundary') && noMunicipio(l.lat, l.lon));
  const ateOBairro = (a: Achado) => Math.min(...lugares.map((l) => distanciaAteCaixa(a.lat, a.lon, l)));
  const distancia = ponto && validos.length ? Math.min(...validos.map((a) => distanciaAteCaixa(ponto.lat, ponto.lon, a))) : null;

  const candidatos = [
    ...(contexto.locais ?? []).filter((l) => mesmoEstabelecimento(l, contexto.nome ?? '')),
    ...(contexto.locaisNaRua ?? []).filter((l) => mesmoTipoNaRua(l, contexto.categoria ?? '', contexto.nome ?? '', contexto.logradouro)),
  ].filter(
    (l) =>
      noMunicipio(l.lat, l.lon) &&
      ((ponto != null && distanciaKm(ponto.lat, ponto.lon, l.lat, l.lon) <= LIMITE_CNES_KM) ||
        validos.some((a) => distanciaAteCaixa(l.lat, l.lon, a) <= LIMITE_LOCAL_KM) ||
        (lugares.length > 0 && ateOBairro(l) <= LIMITE_BAIRRO_KM)),
  );
  // Vários candidatos: fica o mais perto do ponto do CNES (o erro costuma ser pequeno).
  const local = ponto ? candidatos.sort((a, b) => distanciaKm(ponto.lat, ponto.lon, a.lat, a.lon) - distanciaKm(ponto.lat, ponto.lon, b.lat, b.lon))[0] : candidatos[0];
  if (local) {
    const d = ponto ? distanciaKm(ponto.lat, ponto.lon, local.lat, local.lon) : null;
    if (d != null && d <= FOLGA_LOCAL_KM) return { acao: 'manter', distancia: d };
    return { acao: 'mover', lat: local.lat, lon: local.lon, distancia: d, origem: 'estabelecimento' };
  }

  if (!validos.length) return { acao: 'sem_resposta' };
  if (distancia != null && distancia <= LIMITE_KM) return { acao: 'manter', distancia };
  const confirmado = lugares.length
    ? validos.filter((a) => ateOBairro(a) <= LIMITE_BAIRRO_KM).sort((a, b) => ateOBairro(a) - ateOBairro(b))[0]
    : validos.find((a) => citaBairro(a, contexto.bairro, contexto.municipio));
  if (confirmado) return { acao: 'mover', lat: confirmado.lat, lon: confirmado.lon, distancia, origem: 'endereco' };
  if (distancia == null) return { acao: 'mover', lat: validos[0].lat, lon: validos[0].lon, distancia, origem: 'endereco' };
  return { acao: 'duvidoso', distancia };
}
