// Gerador de números "aleatórios" com semente fixa (algoritmo mulberry32).
// Com a mesma semente, a sequência é sempre a mesma: por isso o seed de teste gera exatamente
// os mesmos dados toda vez que roda.

export function criarAleatorio(semente: number) {
  let estado = semente >>> 0;
  /** Número entre 0 (inclusive) e 1 (exclusive). */
  function proximo(): number {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    proximo,
    /** Inteiro entre min e max, incluindo os dois. */
    inteiro: (min: number, max: number) => min + Math.floor(proximo() * (max - min + 1)),
    /** Número decimal entre min e max. */
    entre: (min: number, max: number) => min + proximo() * (max - min),
    /** Verdadeiro com a probabilidade p (0 a 1). */
    chance: (p: number) => proximo() < p,
    /** Um item qualquer da lista. */
    escolher: <T>(lista: readonly T[]): T => lista[Math.floor(proximo() * lista.length)],
  };
}
