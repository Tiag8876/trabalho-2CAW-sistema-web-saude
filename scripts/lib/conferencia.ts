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
  | { acao: 'mover'; lat: number; lon: number; distancia: number | null; origem: 'endereco' | 'estabelecimento' | 'overture' }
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
/** Distância máxima entre o estabelecimento e um endereço já provado no bairro para valer a mesma prova. */
export const COLADO_KM = 0.5;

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
  numero?: string | null;
  locaisNaRua?: Achado[];
  /** estabelecimentos de saúde da Overture Maps perto da unidade (base aberta de lugares; vem antes do OpenStreetMap) */
  locaisOverture?: Achado[];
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
  'sms ses rj ap upa 24h 24 horas cf cms caps capsi ubs ubsf usf esf psf mmf unidade unidades basica saude familia clinica centro municipal estadual federal hospital policlinica posto estrategia atencao psicossocial psico social pronto atendimento socorro geral maternidade doutor doutora farmacia prefeito professor vereador padre tipo para'.split(' '),
);
/** Palavras que distinguem o nome. `lugares` (bairro e município do cadastro) também saem: "UPA Jacarepaguá" não é
 *  o mesmo lugar que "Cartão de Todos Jacarepaguá". O CNES corta nomes ("JACAREPAGU"), por isso vale o começo da palavra. */
export function palavrasProprias(nome: string, lugares: string[] = []): string[] {
  const deLugar = lugares.flatMap((l) => nomeBusca(l).split(' ')).filter((p) => p.length >= 4);
  return nomeBusca(nome)
    .split(' ')
    .filter((p) => p.length >= 4 && !COMUNS.has(p) && !/^\d+$/.test(p) && !deLugar.some((l) => p.startsWith(l) || l.startsWith(p)));
}
// Grafias que variam entre o CNES e os mapas.
// Também tira o tipo da via, por extenso ou abreviado ("Pq.", "Estr.", "R."), dos dois lados.
const TIPOS = /\b(rua|r|avenida|av|estrada|estr|est|parque|pq|praca|pca|pc|travessa|tv|trav|alameda|al|rodovia|rod|largo|lgo|ladeira|lad|beco|via|vila|caminho)\b/g;
const grafia = (t: string) => t.replace(/\bmanoel\b/g, 'manuel').replace(/\bluis\b/g, 'luiz').replace(TIPOS, ' ').replace(/\s+/g, ' ').trim();
// Números de unidade ("Guarani I" e "Guarani III" são postos diferentes) e coisas que só ficam ao lado do prédio.
const NUMERAIS = (t: string) => nomeBusca(t).split(' ').filter((p) => /^(i{1,3}|iv|v|vi{1,3}|ix|x|\d{1,2})$/.test(p)).join(' ');
const ANEXO = /^(bicicletario|estacionamento|ponto de onibus)/;
export const numeraisConflitam = (a: string, b: string) => {
  const [x, y] = [NUMERAIS(a), NUMERAIS(b)];
  return x !== '' && y !== '' && x !== y;
};
const EH_SAUDE_BASE = (a: Achado) => a.classe === 'healthcare' || (a.classe === 'amenity' && ['hospital', 'clinic', 'doctors', 'social_facility', 'health_post'].includes(a.tipo));
const EH_SAUDE = (a: Achado) => EH_SAUDE_BASE(a) && !ANEXO.test(nomeBusca(a.nome.split(',')[0]));

/** O achado é um estabelecimento de saúde com o mesmo nome? Exige palavras próprias em comum (ao menos uma) dos dois lados. */
export function mesmoEstabelecimento(a: Achado, nome: string, lugares: string[] = [], categoria = '', logradouro: string | null = null): boolean {
  if (!EH_SAUDE(a) || numeraisConflitam(nome, a.nome.split(',')[0])) return false;
  // UPA e CAPS: o nome no mapa tem de dizer o tipo ("Centro Médico João XXIII" não é a "UPA João XXIII").
  const titulo = ` ${nomeBusca(a.nome.split(',')[0])} `;
  if ((categoria === 'upa' || categoria === 'caps') && !CHAVES_DO_TIPO[categoria].some((c) => titulo.includes(` ${c} `)) && !(categoria === 'upa' && /emergency/.test(a.tipo))) return false;
  let minhas = palavrasProprias(nome, lugares);
  let dele = new Set(palavrasProprias(a.nome.split(',')[0], lugares));
  // Unidade com o nome do próprio bairro ("UPA Cidade de Deus", "CF Taquara"): sem palavras próprias, vale o nome do lugar,
  // mas só se o nome no mapa também disser o tipo (senão "Cartão de Todos Jacarepaguá" passaria por "UPA Jacarepaguá").
  if (!minhas.length) {
    const tipos = CHAVES_DO_TIPO[categoria] ?? [];
    if (!tipos.some((c) => titulo.includes(` ${c} `))) return false;
    // O do mapa também não pode ter palavra própria: "Hospital Infantil de Belford Roxo" não é o "Hospital Municipal de Belford Roxo".
    if (dele.size) return false;
    // E tem de estar na mesma rua do cadastro ("Maternidade Municipal de Belford Roxo" não é o "Hospital Municipal de Belford Roxo").
    const via = grafia(nomeBusca(semTipoDeVia(logradouro ?? '')));
    if (via.length < 5 || !a.nome.split(',').slice(1).some((p) => mesmaRua(via, grafia(nomeBusca(p))))) return false;
    minhas = palavrasProprias(nome);
    dele = new Set(palavrasProprias(a.nome.split(',')[0]));
    if (!minhas.length) return false;
  }
  const comuns = minhas.filter((p) => dele.has(p)).length;
  // Dos dois lados: metade das minhas palavras e mais da metade das dele ("Tratamento da Mulher" não é "Tratamento da Criança").
  return comuns >= 1 && comuns >= minhas.length / 2 && comuns > dele.size / 2;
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
/** Uma letra de diferença por palavra ("Edgar"/"Edgard", "Votorantim"/"Votorantin") ainda é a mesma rua. */
function quaseIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  // pula uma letra trocada, sobrando ou faltando, e o resto tem de ser igual
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}
/** A via do cadastro aparece no trecho do endereço do mapa, palavra por palavra, tolerando uma letra por palavra. */
export function mesmaRua(via: string, trecho: string): boolean {
  if (trecho.includes(via)) return true;
  const v = via.split(' ').filter((p) => p.length > 2);
  const t = trecho.split(' ');
  return v.length > 0 && v.every((p) => t.some((x) => quaseIgual(p, x)));
}
export function mesmoTipoNaRua(a: Achado, categoria: string, nome: string, logradouro: string | null | undefined, lugares: string[] = [], numero: string | null = null): boolean {
  if (!EH_SAUDE(a) || numeraisConflitam(nome, a.nome.split(',')[0])) return false;
  // Mesmo número de porta (com folga de 100): "R. São Pedro, 455" não é a unidade do 804.
  const meu = Number(numero);
  const dele1 = Number(a.nome.match(/,\s*[^,]*?\b(\d{1,5})\b/)?.[1]);
  if (meu > 0 && dele1 > 0 && Math.abs(meu - dele1) > 100) return false;
  const via = grafia(nomeBusca(semTipoDeVia(logradouro ?? '')));
  const partes = a.nome.split(',').map((p) => grafia(nomeBusca(p)));
  if (via.length < 5 || !partes.slice(1).some((p) => mesmaRua(via, p))) return false;
  const titulo = partes[0];
  if (!(CHAVES_DO_TIPO[categoria] ?? []).some((c) => ` ${titulo} `.includes(` ${c} `)) && !(categoria === 'hospital' && a.tipo === 'hospital')) return false;
  const dele = palavrasProprias(a.nome.split(',')[0], lugares);
  const minhas = new Set(palavrasProprias(nome, lugares));
  return dele.length === 0 || dele.some((p) => minhas.has(p));
}

/** Regra, em ordem:
 *  1) o próprio estabelecimento achado pelo nome (primeiro na Overture Maps, depois no OpenStreetMap), se ficar perto do endereço ou no bairro do cadastro → pin vai para ele;
 *  2) ponto do CNES perto da rua do endereço → mantém;
 *  3) longe → só move para o endereço se ele ficar no bairro do cadastro (ruas de mesmo nome existem em vários bairros). */
export function decidir(ponto: { lat: number; lon: number } | null, achados: Achado[], contexto: Contexto, noMunicipio: (lat: number, lon: number) => boolean): Decisao {
  const validos = achados.filter((a) => noMunicipio(a.lat, a.lon));
  const lugares = (contexto.lugaresDoBairro ?? []).filter((l) => (l.classe === 'place' || l.classe === 'boundary') && noMunicipio(l.lat, l.lon));
  const ateOBairro = (a: Achado) => Math.min(...lugares.map((l) => distanciaAteCaixa(a.lat, a.lon, l)));
  const distancia = ponto && validos.length ? Math.min(...validos.map((a) => distanciaAteCaixa(ponto.lat, ponto.lon, a))) : null;

  // Perto do ponto do CNES basta. Longe dele (o CNES pode estar a km), só com a prova do bairro do cadastro:
  // nomes e ruas se repetem pela cidade, e um homônimo do outro lado estragaria um pin.
  // Prova do bairro: perto do lugar do bairro no mapa, ou colado (até 500 m) num endereço que cita o bairro do cadastro.
  const enderecosDoBairro = validos.filter((a) => (lugares.length ? ateOBairro(a) <= LIMITE_BAIRRO_KM : citaBairro(a, contexto.bairro, contexto.municipio)));
  const noBairro = (l: Achado) =>
    (lugares.length > 0 && ateOBairro(l) <= LIMITE_BAIRRO_KM) || enderecosDoBairro.some((a) => distanciaAteCaixa(l.lat, l.lon, a) <= COLADO_KM);
  const aceitavel = (l: Achado) =>
    noMunicipio(l.lat, l.lon) &&
    ((ponto != null && distanciaKm(ponto.lat, ponto.lon, l.lat, l.lon) <= LIMITE_CNES_KM) ||
      noBairro(l) ||
      (lugares.length === 0 && ponto == null && validos.some((a) => distanciaAteCaixa(l.lat, l.lon, a) <= LIMITE_LOCAL_KM)));
  const lugaresDoCadastro = [contexto.bairro ?? '', contexto.municipio ?? ''];
  const nome = contexto.nome ?? '';
  const porNome = (l: Achado) => mesmoEstabelecimento(l, nome, lugaresDoCadastro, contexto.categoria ?? '', contexto.logradouro ?? null);
  const porTipoNaRua = (l: Achado) => mesmoTipoNaRua(l, contexto.categoria ?? '', nome, contexto.logradouro, lugaresDoCadastro, contexto.numero ?? null);
  const doMesmoLugar = (lista: Achado[] | undefined) => (lista ?? []).filter((l) => porNome(l) || porTipoNaRua(l));
  // Vários candidatos: fica o mais perto da rua do endereço; sem rua achada, o mais perto do ponto do CNES.
  const ateARua = (l: Achado) => (validos.length ? Math.min(...validos.map((a) => distanciaAteCaixa(l.lat, l.lon, a))) : ponto ? distanciaKm(ponto.lat, ponto.lon, l.lat, l.lon) : 0);
  const maisPerto = (c: Achado[]) => [...c].sort((a, b) => ateARua(a) - ateARua(b))[0];
  const fontes: [Achado[], 'overture' | 'estabelecimento'][] = [
    [doMesmoLugar(contexto.locaisOverture).filter(aceitavel), 'overture'],
    [
      [
        ...(contexto.locais ?? []).filter(porNome),
        ...(contexto.locaisNaRua ?? []).filter(porTipoNaRua),
      ].filter(aceitavel),
      'estabelecimento',
    ],
  ];
  for (const [candidatos, origem] of fontes) {
    const local = maisPerto(candidatos);
    if (!local) continue;
    const d = ponto ? distanciaKm(ponto.lat, ponto.lon, local.lat, local.lon) : null;
    if (d != null && d <= FOLGA_LOCAL_KM) return { acao: 'manter', distancia: d };
    return { acao: 'mover', lat: local.lat, lon: local.lon, distancia: d, origem };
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
