// Faixas de aviso que o enunciado exige: dados de teste e modo offline (plano B).
// Ícone + texto: a mensagem não depende só da cor da faixa.
import { formatarData } from '../util/datas';

// No celular os avisos são uma linha fina (o mapa precisa do espaço); no computador ganham a explicação completa.
const BASE = 'flex items-center gap-1.5 border-b px-3 py-1 text-[11px] leading-tight sm:gap-2 sm:rounded-campo sm:border sm:px-4 sm:py-2 sm:text-sm';

export function AvisoTeste() {
  return (
    <p role="note" className={`${BASE} border-agulha-escura bg-aviso-fundo font-semibold text-aviso-texto`}>
      <span aria-hidden="true">⚠</span> Dados de teste, não são reais.
    </p>
  );
}

export function AvisoOffline({ data }: { data: string | null }) {
  return (
    <p role="note" className={`${BASE} border-borda bg-superficie-2 text-texto`}>
      <span aria-hidden="true">⦸</span>
      <span>
        Dados de {formatarData(data)} (modo offline)
        <span className="hidden sm:inline">: a base de dados não respondeu e o app está usando uma cópia salva dos dados reais</span>.
      </span>
    </p>
  );
}
