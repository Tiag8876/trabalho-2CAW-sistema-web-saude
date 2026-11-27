// Regra de prioridade das listas (pedido do usuário): primeiro o que atende urgência e o dia a dia,
// depois o resto. UPA → clínica da família/UBS → hospital → maternidade → policlínica → CAPS.
import type { Categoria } from '../dominio/categorias.js';

export const PRIORIDADE: Record<Categoria, number> = { upa: 0, ubs: 1, hospital: 2, maternidade: 3, policlinica: 4, caps: 5 };

type Item = { cat: Categoria; km: number; doBairro?: boolean };

/** Ordena uma lista já escolhida: quem é do bairro primeiro; dentro de cada grupo, pela prioridade do tipo e depois pela distância. */
export function porPrioridade<T extends Item>(a: T, b: T): number {
  return Number(!!b.doBairro) - Number(!!a.doBairro) || PRIORIDADE[a.cat] - PRIORIDADE[b.cat] || a.km - b.km;
}
