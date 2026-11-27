// Lê o arquivo da Overture Maps (data/geocode/overture_rj.json) e devolve os estabelecimentos perto de um ponto,
// no mesmo formato "Achado" do Nominatim, para a regra de conferência tratar as duas fontes do mesmo jeito.
import { existsSync, readFileSync } from 'node:fs';
import { distanciaKm } from '../../src/util/distancia.js';
import type { Achado } from './geocode.js';

export const ARQUIVO_OVERTURE = 'data/geocode/overture_rj.json';
/** Confiança mínima que a Overture dá ao lugar (0 a 1). Abaixo disso o registro costuma estar velho ou repetido. */
export const CONFIANCA_MINIMA = 0.5;

type Linha = [string | null, string | null, number, number, number, string | null, string | null, (string | null)?];

/** Converte uma linha da Overture em Achado: nome, endereço e cidade viram o "nome" separado por vírgulas (como no Nominatim). */
export function paraAchado([nome, categoria, , lat, lon, endereco, cidade]: Linha): Achado {
  return { lat, lon, caixa: [lat, lat, lon, lon], classe: 'healthcare', tipo: categoria ?? 'health_care', nome: [nome ?? '', endereco ?? '', cidade ?? ''].join(', ') };
}

export class BaseOverture {
  private grade = new Map<string, Achado[]>(); // quadradinhos de ~1 km para procurar rápido
  private porPonto = new Map<string, Linha>();
  readonly release: string;
  readonly total: number;

  constructor(arquivo = ARQUIVO_OVERTURE) {
    const dados = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : { release: '', linhas: [] };
    this.release = dados.release;
    const linhas = (dados.linhas as Linha[]).filter((l) => l[0] && l[2] >= CONFIANCA_MINIMA);
    this.total = linhas.length;
    for (const l of linhas) {
      const k = BaseOverture.chave(l[3], l[4]);
      (this.grade.get(k) ?? this.grade.set(k, []).get(k)!).push(paraAchado(l));
      this.porPonto.set(`${l[3]}|${l[4]}`, l);
    }
  }

  private static chave(lat: number, lon: number) {
    return `${Math.floor(lat * 100)}|${Math.floor(lon * 100)}`;
  }

  /** Endereço que a Overture tem para o lugar neste ponto exato (o lugar escolhido como pin). */
  enderecoEm(lat: number, lon: number): { rua: string | null; cep: string | null } | null {
    const l = this.porPonto.get(`${lat}|${lon}`);
    return l ? { rua: l[5], cep: l[7]?.replace(/\D/g, '') || null } : null;
  }

  /** Estabelecimentos a até `km` do ponto. */
  perto(lat: number, lon: number, km: number): Achado[] {
    const passos = Math.ceil(km);
    const [a, b] = [Math.floor(lat * 100), Math.floor(lon * 100)];
    const saida: Achado[] = [];
    for (let i = -passos; i <= passos; i++)
      for (let j = -passos; j <= passos; j++)
        for (const x of this.grade.get(`${a + i}|${b + j}`) ?? []) if (distanciaKm(lat, lon, x.lat, x.lon) <= km) saida.push(x);
    return saida;
  }
}
