// Formata datas para o padrão brasileiro (18/11/2026), sempre no fuso de Brasília.
// Cuidado: "2026-11-18" sozinho seria lido como meia-noite UTC, que em Brasília ainda é dia 17.
// Por isso datas sem hora são formatadas direto do texto, sem passar por fuso.

export function formatarData(valor: string | null | undefined): string {
  if (!valor) return 'data desconhecida';
  const soData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (soData) return `${soData[3]}/${soData[2]}/${soData[1]}`;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return 'data desconhecida';
  return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}
