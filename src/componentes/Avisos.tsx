// Faixas de aviso que o enunciado exige: dados de teste e modo offline (plano B).
// Ícone + texto: a mensagem não depende só da cor da faixa.
import { formatarData } from '../util/datas';

export function AvisoTeste() {
  return (
    <p role="note" className="flex items-center gap-2 rounded-campo border border-agulha-escura bg-aviso-fundo px-4 py-2 text-sm font-semibold text-aviso-texto">
      <span aria-hidden="true">⚠</span> Dados de teste, não são reais.
    </p>
  );
}

export function AvisoOffline({ data }: { data: string | null }) {
  return (
    <p role="note" className="flex items-center gap-2 rounded-campo border border-borda bg-superficie-2 px-4 py-2 text-sm text-texto">
      <span aria-hidden="true">⦸</span> Dados de {formatarData(data)} (modo offline): a base de dados não respondeu e o app está usando
      uma cópia salva dos dados reais.
    </p>
  );
}
