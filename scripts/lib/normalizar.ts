// Funções puras usadas pela carga: limpam textos e aplicam as regras de classificação.
// Ficam separadas do script para poderem ser testadas sem banco (tests/normalizar.test.ts).

import { nomeBusca } from '../../shared/texto.js';

export { nomeBusca };

const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'a', 'o']);
const SIGLAS = new Set(['UBS', 'UPA', 'CAPS', 'CMS', 'ESF', 'SMS', 'HU', 'II', 'III', 'IV', 'VI', 'AD', 'IJ', 'SUS', 'RJ', 'CF', 'PAM', 'CER', 'UTI', 'SPA', 'HGNI', 'INCA', 'INTO', 'IFF']);

/** "CMS JOAO DA SILVA" -> "CMS Joao da Silva". Siglas conhecidas ficam em maiúsculas. */
export function nomeProprio(texto: string): string {
  const palavras = texto.replace(/�/g, '').trim().replace(/\s+/g, ' ').split(' ');
  return palavras
    .map((p, i) => {
      const sup = p.toUpperCase();
      if (SIGLAS.has(sup.replace(/[^A-Z]/g, ''))) return sup;
      const min = p.toLowerCase();
      if (i > 0 && MINUSCULAS.has(min)) return min;
      return min.charAt(0).toUpperCase() + min.slice(1);
    })
    .join(' ');
}

export type Categoria = 'ubs' | 'upa' | 'hospital' | 'caps' | 'policlinica';

/** Tipos do CNES (TP_UNIDADE) que a carga mantém, e a categoria simples usada no app. */
export const CATEGORIA_POR_TIPO: Record<string, Categoria> = {
  '1': 'ubs', // posto de saúde
  '2': 'ubs', // centro de saúde / unidade básica
  '15': 'ubs', // unidade mista
  '73': 'upa', // pronto atendimento
  '20': 'upa', // pronto-socorro geral
  '21': 'upa', // pronto-socorro especializado
  '5': 'hospital', // hospital geral
  '7': 'hospital', // hospital especializado
  '70': 'caps', // centro de atenção psicossocial
  '4': 'policlinica', // policlínica
};

export function categoriaDoTipo(tipo: string): Categoria | null {
  return CATEGORIA_POR_TIPO[tipo.trim()] ?? null;
}

/** Indicadores ST_* do CSV vêm como "1.0"/"0.0" (às vezes "1"/"0" ou vazio). */
export function flag(valor: string | undefined): boolean {
  return Number((valor ?? '').replace(',', '.')) === 1;
}

/**
 * Regra de maternidade (o CNES não tem esse tipo): hospital (5 ou 7) com centro obstétrico,
 * ou com "MATERN" no nome.
 */
export function ehMaternidade(tipo: string, centroObstetrico: boolean, nome: string): boolean {
  if (tipo !== '5' && tipo !== '7') return false;
  return centroObstetrico || nomeBusca(nome).includes('matern');
}

/** Converte e valida a coordenada: só aceita pontos dentro da caixa aproximada do estado do RJ. */
export function coordenada(lat: string | undefined, lon: string | undefined): { lat: number; lon: number } | null {
  const la = Number((lat ?? '').trim().replace(',', '.'));
  const lo = Number((lon ?? '').trim().replace(',', '.'));
  if (!lat?.trim() || !lon?.trim() || !Number.isFinite(la) || !Number.isFinite(lo)) return null;
  if (la < -23.6 || la > -20.6 || lo < -45.1 || lo > -40.8) return null;
  return { lat: la, lon: lo };
}

/** O CNES usa o código IBGE de 6 dígitos (sem o dígito verificador); o IBGE usa 7. */
export function ibge7para6(codigo: number | string): string {
  return String(codigo).slice(0, 6);
}

/** Natureza jurídica que começa com 1 = administração pública. */
export function naturezaPublica(naturezaJuridica: string): boolean {
  return naturezaJuridica.trim().startsWith('1');
}

/** Limpa campos de texto opcionais: vazio vira null. */
export function textoOuNulo(v: string | undefined): string | null {
  const t = (v ?? '').replace(/�/g, '').trim().replace(/\s+/g, ' ');
  return t ? t : null;
}

/** Unidade de acesso fechado: só atende militares, policiais, bombeiros ou pessoas presas. É pública, mas não é porta do SUS
 *  para o cidadão (o CNES marca muitas como públicas). Regra pelo nome, porque o arquivo não tem um campo para isso. */
const ACESSO_RESTRITO = /\b(exercito|militar|militares|naval|marinha|aeronautica|cbmerj|bombeiros?|policia|pmerj|seppen|seap|presidio|penitenciari[ao]|penal|custodia|cadeia|batalhao|quartel|brigada|fuzileiros)\b/;
// Unidades militares cujo nome não diz isso (HGeRJ é o hospital do Exército em Deodoro).
const RESTRITOS_PELO_NOME = new Set(['hospital geral do rio de janeiro']);
export function acessoRestrito(nome: string): boolean {
  const n = nomeBusca(nome);
  return ACESSO_RESTRITO.test(n) || RESTRITOS_PELO_NOME.has(n);
}

/** Cadastros que não são porta de atendimento: tipo trocado no CNES ("Sala Lilás" como pronto atendimento) e setores administrativos cadastrados como UBS. */
export function foraDoMapa(nome: string): boolean {
  const n = nomeBusca(nome);
  // Setores da secretaria (vigilância, coordenação, farmácia, NASF, laboratório...) cadastrados como UBS: não atendem quem chega.
  return /\bsala lilas\b/.test(n) || /^(subsecretaria|secretaria|coordenacao|nasf|farmacia|vigilancia|unidade de vigilancia|centro de vigilancia|departamento de vigilancia|gerencia|gan gerencia|nucleo de gerenciamento|laboratorio|centro de convivencia|associacao dos aposentados)\b/.test(n);
}
