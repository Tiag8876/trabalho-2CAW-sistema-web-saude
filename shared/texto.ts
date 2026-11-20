// Regra única de busca de texto, usada pela carga (scripts/), pela API (server/) e, mais tarde, pelo front.
// Ter uma só função evita que a busca e os dados gravados sigam regras diferentes.

/** Minúsculas, sem acento, sem pontuação e com espaços simples. "São Gonçalo" -> "sao goncalo". */
export function nomeBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // acentos viram letras simples
    .replace(/�/g, '') // caractere que substitui bytes inválidos do CSV do CNES
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
