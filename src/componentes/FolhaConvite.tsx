// Folha de baixo do mapa no celular, no estado "convite": a pergunta e o botão principal (enxuta: o mapa é o foco).
// É um componente separado para aparecer no PRIMEIRO instante da página (antes de o código do mapa chegar)
// e continuar igual depois que o mapa monta: a pessoa já vê o que fazer enquanto o mapa carrega.
type Props = { titulo?: string; /** Linha de apoio opcional (ex.: dica depois de escolher um município). */ texto?: string; /** Sem esta função (computador), não há botão de localização: a busca por CEP é o caminho. */ aoLocalizar?: () => void; localizando?: boolean };

const TITULO_PADRAO = 'Qual porta do SUS você procura hoje?';

export function FolhaConvite({
  titulo = TITULO_PADRAO,
  texto,
  aoLocalizar,
  localizando,
}: Props) {
  return (
    <div>
      {/* Título e dica num bloco só de texto (é o primeiro conteúdo grande que o navegador pinta). */}
      <p className="text-[13px] leading-snug text-texto-sec">
        {/* No computador o título do painel já faz a pergunta: aqui só fica a dica. */}
        {(aoLocalizar || titulo !== TITULO_PADRAO) && <strong className="block font-titulo text-base font-medium leading-snug text-texto baixa:text-[15px]">{titulo}</strong>}
        {texto}
      </p>
      {aoLocalizar ? (
      <button
        type="button"
        onClick={aoLocalizar}
        disabled={localizando}
        className="mt-1.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-campo bg-texto font-bold text-fundo active:scale-[0.98] disabled:opacity-60"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
        {localizando ? 'Localizando...' : 'Ver unidades perto de mim'}
      </button>
      ) : (
        <p className="text-[13px] text-texto-sec">Digite seu CEP, bairro ou município na busca acima para ver as unidades mais perto.</p>
      )}
    </div>
  );
}

/** Moldura da folha (cantos de cima arredondados, borda de tinta e a "alça"). */
export const CLASSE_FOLHA =
  'absolute inset-x-0 bottom-0 z-[700] rounded-t-[18px] border-x-[1.5px] border-t-[1.5px] border-texto bg-superficie px-3 pb-2 pt-1.5 shadow-[0_-4px_16px_rgb(20_40_58/0.12)] baixa:pb-1 baixa:pt-1';
