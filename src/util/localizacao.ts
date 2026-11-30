// Regras da localização do aparelho (funções puras, testadas). No computador não há GPS: o navegador estima pela rede
// e pode errar por quilômetros. Por isso guardamos a leitura mais precisa e avisamos quando ela é fraca.
export type Leitura = { lat: number; lon: number; precisaoM: number };

/** Já está boa: para de esperar leituras melhores. */
export const PRECISAO_BOA_M = 100;
/** Pior que isso, a tela avisa e sugere CEP ou arrastar o pin. */
export const LIMITE_AVISO_M = 300;

/** Fica com a leitura de menor erro. */
export function melhorLeitura(atual: Leitura | null, nova: Leitura): Leitura {
  return !atual || nova.precisaoM < atual.precisaoM ? nova : atual;
}

/** "cerca de 5 km", "cerca de 800 m". */
export function textoPrecisao(m: number): string {
  return m >= 1000 ? `cerca de ${Math.round(m / 1000).toLocaleString('pt-BR')} km` : `cerca de ${Math.round(m / 50) * 50} m`;
}

export function precisaoFraca(m: number | undefined): boolean {
  return m != null && m > LIMITE_AVISO_M;
}
