// Modo "dados de teste": a página aberta com ?teste=1 repassa esse pedido para a API,
// que então inclui as linhas fictícias e avisa (contem_dados_teste). Sem ?teste=1, nada de teste aparece.
export function pedeDadosDeTeste(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('teste') === '1';
}

/** Acrescenta teste=1 a uma rota da API quando a página está no modo de teste. */
export function rotaApi(caminho: string): string {
  if (!pedeDadosDeTeste()) return caminho;
  return caminho + (caminho.includes('?') ? '&' : '?') + 'teste=1';
}
