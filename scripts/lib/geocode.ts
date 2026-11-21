// Conversa com o Nominatim (OpenStreetMap) para achar o ponto de um endereço, guardando as respostas num arquivo
// (data/geocode/nominatim.json) para nunca perguntar a mesma coisa duas vezes. Respeita 1 consulta por segundo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export type Achado = { lat: number; lon: number; /** sul, norte, oeste, leste */ caixa: [number, number, number, number]; classe: string; tipo: string; nome: string };

export const ARQUIVO_CACHE = 'data/geocode/nominatim.json';
const INTERVALO_MS = 1100;

export class CacheGeocode {
  private dados: Record<string, Achado[]>;
  private novos = 0;
  private ultima = 0;
  consultas = 0;

  constructor(private arquivo = ARQUIVO_CACHE) {
    this.dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : {};
  }

  tem(chave: string) {
    return chave in this.dados;
  }
  ler(chave: string): Achado[] | undefined {
    return this.dados[chave];
  }
  salvar() {
    // Chaves em ordem: o arquivo muda pouco de uma carga para outra (bom para o git).
    const ordenado = Object.fromEntries(Object.keys(this.dados).sort().map((k) => [k, this.dados[k]]));
    writeFileSync(this.arquivo, JSON.stringify(ordenado));
    this.novos = 0;
  }

  /** Busca no cache; se não houver, pergunta ao Nominatim (esperando o intervalo) e guarda. */
  async buscar(chave: string, parametros: Record<string, string>): Promise<Achado[]> {
    const guardado = this.dados[chave];
    if (guardado) return guardado;
    const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'jsonv2', limit: '8', countrycodes: 'br', ...parametros })}`;
    for (let tentativa = 1; ; tentativa++) {
      const espera = this.ultima + INTERVALO_MS - Date.now();
      if (espera > 0) await new Promise((r) => setTimeout(r, espera));
      this.ultima = Date.now();
      this.consultas++;
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'mapa-saude-academico/1.0', accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const lista = (await r.json()) as any[];
        const achados: Achado[] = lista.map((x) => ({
          lat: Number(x.lat),
          lon: Number(x.lon),
          caixa: x.boundingbox.map(Number) as Achado['caixa'],
          classe: x.category,
          tipo: x.type,
          nome: String(x.display_name).split(',').slice(0, 4).join(',').slice(0, 120),
        }));
        this.dados[chave] = achados;
        if (++this.novos >= 25) this.salvar();
        return achados;
      } catch (e) {
        if (tentativa >= 4) {
          this.salvar();
          throw new Error(`Nominatim não respondeu (${(e as Error).message}). O que já foi consultado está salvo; rode de novo para continuar.`);
        }
        await new Promise((r) => setTimeout(r, 30000 * tentativa));
      }
    }
  }
}

/** "RUA X" + "129" → parâmetros da busca por rua; o número só entra quando é número de verdade. */
export function consultaRua(logradouro: string, numero: string | null, municipio: string) {
  const n = numero && /^\d+$/.test(numero.trim()) ? `${Number(numero)} ` : '';
  return { chave: `rua|${logradouro}|${n.trim()}|${municipio}`, parametros: { street: `${n}${logradouro}`, city: municipio, state: 'Rio de Janeiro' } };
}
export function consultaCep(cep: string) {
  return { chave: `cep|${cep}`, parametros: { postalcode: `${cep.slice(0, 5)}-${cep.slice(5)}`, state: 'Rio de Janeiro' } };
}

// O CNES muitas vezes escreve "RUA" onde o mapa diz "Avenida" (ou abrevia: "AV", "R", "ESTR"). Tirar o tipo ajuda a achar.
const TIPO_VIA = /^(RUA|R|AVENIDA|AV|AVN|ESTRADA|ESTR|EST|TRAVESSA|TRAV|TV|PRACA|PCA|PC|RODOVIA|ROD|ALAMEDA|AL|LARGO|LGO|BECO|LADEIRA|LAD|VIA)\.?\s+/i;
export function semTipoDeVia(logradouro: string): string {
  return logradouro.trim().replace(TIPO_VIA, '');
}
/** Segunda tentativa: busca livre só com o nome da via (sem "RUA"/"AV") e o município. */
export function consultaLivre(logradouro: string, municipio: string) {
  const nome = semTipoDeVia(logradouro);
  return { chave: `livre|${nome}|${municipio}`, parametros: { q: `${nome}, ${municipio}, RJ` } };
}

/** Onde fica o bairro do cadastro: serve de prova independente para saber se o endereço achado é mesmo o da unidade. */
export function consultaBairro(bairro: string, municipio: string) {
  const nome = bairro.trim();
  return { chave: `bairro|${nome}|${municipio}`, parametros: { q: `${nome}, ${municipio}, RJ` } };
}

// Siglas e códigos que o CNES põe no nome e que o mapa não usa ("SMS CF Fulano Ap 10" → "CF Fulano").
const SIGLAS_NOME = /\b(SMS|SES RJ|SES|AP \d+|RJ)\b/gi;
/** Busca pelo nome do próprio estabelecimento (hospital, UPA, clínica) no município. */
export function consultaNome(nome: string, municipio: string) {
  const limpo = nome.replace(SIGLAS_NOME, ' ').replace(/\s+/g, ' ').trim();
  return { chave: `nome|${limpo}|${municipio}`, parametros: { q: `${limpo}, ${municipio}, RJ` } };
}

// Palavra que o mapa costuma usar para cada tipo de unidade (muitas estão cadastradas só como "UPA", "CAPS"...).
export const PALAVRA_DO_TIPO: Record<string, string> = { upa: 'UPA', hospital: 'hospital', caps: 'CAPS', ubs: 'saude', policlinica: 'policlinica', maternidade: 'maternidade' };
/** Busca por um estabelecimento daquele tipo na rua do cadastro ("UPA" na "Rua André Rocha"). */
export function consultaTipoNaRua(categoria: string, logradouro: string, municipio: string) {
  const palavra = PALAVRA_DO_TIPO[categoria] ?? 'saude';
  return { chave: `tipo|${palavra}|${logradouro}|${municipio}`, parametros: { amenity: palavra, street: logradouro, city: municipio, state: 'Rio de Janeiro' } };
}
