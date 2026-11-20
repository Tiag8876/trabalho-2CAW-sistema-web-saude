// Contraste entre duas cores pela fórmula da WCAG 2 (a mesma usada pelos verificadores de acessibilidade).
// Resultado de 1 (nenhum contraste) a 21 (preto no branco). Texto normal precisa de pelo menos 4,5 (nível AA).

/** Aceita "#1b6ca8" e a forma curta "#fff" (o CSS compactado do build usa a forma curta). */
function expandir(hex: string): string {
  const h = hex.trim().replace('#', '');
  return h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
}

function luminancia(hex: string): number {
  const h = expandir(hex);
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Cor inválida: ${hex}`);
  const canais = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canais.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(corA: string, corB: string): number {
  const [clara, escura] = [luminancia(corA), luminancia(corB)].sort((a, b) => b - a);
  return (clara + 0.05) / (escura + 0.05);
}
