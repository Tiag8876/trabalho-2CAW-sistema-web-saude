// Diz se o bairro escrito no cadastro de uma unidade é o bairro que a pessoa escolheu na busca (os dois já em nomeBusca).
// O CNES corta e junta nomes ("TAQUARA JACAREPAGU"): conta quem começa com o nome escolhido, ou vice-versa.
export function mesmoBairro(deles: string, escolhido: string): boolean {
  return deles !== '' && escolhido !== '' && (deles === escolhido || deles.startsWith(`${escolhido} `) || escolhido.startsWith(`${deles} `));
}
