// CNEFE (IBGE, Censo 2022): endereço e coordenada, medida em campo, de cada estabelecimento de saúde do RJ.
// Fonte oficial usada para pôr o pin no endereço exato da unidade do CNES (funções puras, testadas em tests/cnefe.test.ts).
import { existsSync, readFileSync } from 'node:fs';
import { nomeBusca } from '../../shared/texto.js';
import { distanciaKm } from '../../src/util/distancia.js';
import { mesmaRua, palavrasProprias } from './conferencia.js';
import { semTipoDeVia } from './geocode.js';

/** Um estabelecimento de saúde do CNEFE (só o que serve para casar; nada de domicílio). */
export type EstabCnefe = { mun: number; cep: string; localidade: string; rua: string; ruaTexto?: string; num: number; lat: number; lon: number; nivel: number; nome: string };
export type UnidadeParaCasar = { nome: string; municipio?: string; categoria: string; logradouro: string | null; numero: string | null; bairro: string | null; cep: string | null; lat: number | null; lon: number | null };

// O nome no CNEFE tem de ser de um serviço de saúde compatível com o tipo da unidade.
const DO_TIPO: Record<string, RegExp> = {
  upa: /\b(upa|pronto|urgencia|emergencia|socorro|pre hospitalar|24 ?h|24 horas|posto de atendimento)\b/,
  ubs: /\b(posto|saude|ubs|ubsf|usf|esf|psf|familia|cms|unidade|ambulatorio|medico|medica|clinica|pmf|mmf|programa)\b/,
  hospital: /\b(hospital|hospitalar|instituto|santa casa|maternidade|casa de saude|casa de caridade|sanatorio)\b/,
  maternidade: /\b(maternidade|hospital|materno)\b/,
  caps: /\b(caps|capsi|psicossocial|saude mental|atencao psicossocial)\b/,
  policlinica: /\b(policlinica|ambulatorio|especialidades|saude|pam|clinica|centro)\b/,
};
// Vizinho no mesmo endereço que não é a unidade (academia, consultório particular, odontologia...).
// Vizinho no mesmo endereço que não é a unidade: particular, consultório, laboratório, setor da secretaria... (começo de palavra).
const NAO_E = /\b(particular|academia|consultori|odonto|dentari|dentist|estetic|farmac|drogari|laborator|imagem|veterinar|psicopedagog|otica|fisioterap|pilates|spa\b|antig|secretaria|residencia terapeutica|clinica integrada|assistencia medica|essencial|medicina e saude|centro medico|homeopa|imune|vacina|plano de saude|convenio|anexo|casa anexa)/;

export function nomeCompativel(nomeCnefe: string, categoria: string, nomeCnes: string): boolean {
  const n = nomeBusca(nomeCnefe);
  if (!n || NAO_E.test(n)) return false;
  if (nomeEmComum(nomeCnefe, nomeCnes)) return true; // nome próprio em comum ("Vilar Novo", "Henrique Sergio Gregori")
  return (DO_TIPO[categoria] ?? DO_TIPO.ubs).test(n);
}
/** Os dois nomes têm uma palavra própria em comum, sem contar o nome do bairro e do município ("Imune Itaipava" não é a "UPA Itaipava"). */
export function nomeEmComum(a: string, b: string, lugares: string[] = []): boolean {
  const meus = new Set(palavrasProprias(b, lugares));
  return palavrasProprias(a, lugares).some((p) => meus.has(p));
}

/** A localidade do CNEFE e o bairro do CNES são o mesmo lugar? (o CNES corta nomes: "COCOTA ILHA DO GOVER") */
export function mesmaLocalidade(localidade: string, bairro: string | null): boolean {
  const a = nomeBusca(localidade);
  const b = nomeBusca(bairro ?? '');
  // uma letra de diferença por palavra também vale ("CIDADES DE DEUS" × "CIDADE DE DEUS")
  return a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a) || a.includes(b) || b.includes(a) || mesmaRua(a, b) || mesmaRua(b, a));
}

export type Casamento = { lat: number; lon: number; nome: string; rua: string; num: number; cep: string; motivo: 'numero' | 'sem_numero' };

/** Acha a unidade no CNEFE: mesma rua (tolerando grafia) e
 *  - com número: o mesmo número (±10) e nome de saúde compatível;
 *  - sem número: nome compatível, único na rua, e prova de lugar (mesmo bairro ou CEP, ou até 2 km do ponto do CNES).
 *  Só coordenada de endereço ou de face de quadra (nível ≤ 3). Na dúvida, não casa. */
export function casarCnefe(u: UnidadeParaCasar, candidatos: EstabCnefe[]): Casamento | null {
  const via = nomeBusca(semTipoDeVia(u.logradouro ?? ''));
  if (via.length < 4) return null;
  const num = Number((u.numero ?? '').replace(/\D/g, '')) || 0;
  const naRua = candidatos.filter((e) => e.nivel <= 3 && mesmaRua(via, e.rua) && nomeCompativel(e.nome, u.categoria, u.nome));
  const noLugar = (e: EstabCnefe) =>
    mesmaLocalidade(e.localidade, u.bairro) || (!!u.cep && e.cep === u.cep) || (u.lat != null && u.lon != null && distanciaKm(u.lat, u.lon, e.lat, e.lon) <= 2);
  if (num > 0) {
    const mesmos = naRua.filter((e) => e.num > 0 && Math.abs(e.num - num) <= 10 && noLugar(e)).sort((a, b) => Math.abs(a.num - num) - Math.abs(b.num - num));
    if (mesmos.length) return { lat: mesmos[0].lat, lon: mesmos[0].lon, nome: mesmos[0].nome, rua: mesmos[0].ruaTexto ?? mesmos[0].rua, num: mesmos[0].num, cep: mesmos[0].cep, motivo: 'numero' };
  }
  // O CNES tem número e ele não bateu: só aceita outro ponto da rua se o nome próprio for o mesmo
  // (senão o "Hospital São Francisco, 1033" iria para o "Hospital Militar, 54" da mesma rua).
  const lugares = [u.bairro ?? '', u.municipio ?? ''];
  const semNumero = naRua.filter((e) => noLugar(e) && (num === 0 || nomeEmComum(e.nome, u.nome, lugares)));
  // Sem número (ou o número não achado): só se houver um único estabelecimento compatível nessa rua, nesse lugar.
  const distintos = semNumero.filter((e, i) => semNumero.findIndex((x) => distanciaKm(x.lat, x.lon, e.lat, e.lon) < 0.03) === i);
  if (distintos.length === 1) { const e = distintos[0]; return { lat: e.lat, lon: e.lon, nome: e.nome, rua: e.ruaTexto ?? e.rua, num: e.num, cep: e.cep, motivo: 'sem_numero' }; }
  return null;
}

/** Lê data/bruto/cnefe/saude_rj.json e separa por município. Sem o arquivo, não casa nada (a conferência segue com as outras fontes). */
export class BaseCnefe {
  private porMunicipio = new Map<number, EstabCnefe[]>();
  readonly total: number;
  constructor(arquivo = 'data/bruto/cnefe/saude_rj.json') {
    const dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : { linhas: [] };
    for (const [mun, cep, localidade, rua, num, lat, lon, nivel, nome] of dados.linhas as [number, string, string, string, number, number, number, number, string][]) {
      const e = { mun, cep, localidade, rua: nomeBusca(rua), ruaTexto: rua, num, lat, lon, nivel, nome };
      (this.porMunicipio.get(mun) ?? this.porMunicipio.set(mun, []).get(mun)!).push(e);
    }
    this.total = (dados.linhas as unknown[]).length;
  }
  doMunicipio(id: number): EstabCnefe[] {
    return this.porMunicipio.get(id) ?? [];
  }
}
