// Regra de prioridade das listas (pedido do usuário): primeiro o que atende urgência e o dia a dia,
// depois o resto. UPA → clínica da família/UBS → hospital → maternidade → policlínica → CAPS.
import type { Categoria } from '../dominio/categorias.js';

export const PRIORIDADE: Record<Categoria, number> = { upa: 0, ubs: 1, hospital: 2, maternidade: 3, policlinica: 4, caps: 5 };

/** nivel: 0 geral 24 h, 1 geral, 2 especializado; sus: atende pelo SUS (militares e afins não). */
type Item = { cat: Categoria; km: number; doBairro?: boolean; nivel?: number; sus?: boolean };

/** Ordena uma lista já escolhida: quem é do bairro primeiro; dentro de cada grupo, pela prioridade do tipo, geral antes de especializado e depois a distância. */
export function porPrioridade<T extends Item>(a: T, b: T): number {
  // Dentro do tipo: quem atende o público pelo SUS antes; depois o geral 24 h (Cardoso Fontes, Lourenço Jorge),
  // o geral e por fim o especializado (psiquiátrico, dermatologia); empate, a mais perto.
  return (
    Number(!!b.doBairro) - Number(!!a.doBairro) ||
    PRIORIDADE[a.cat] - PRIORIDADE[b.cat] ||
    Number(a.sus === false) - Number(b.sus === false) ||
    (a.cat === 'hospital' ? (a.nivel ?? 1) - (b.nivel ?? 1) : 0) ||
    a.km - b.km
  );
}
