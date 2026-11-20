// Loading: uma bússola cuja agulha "procura o norte" (vai e volta até parar), com o texto do que está acontecendo.
// role="status" faz o leitor de tela anunciar o texto. Com movimento reduzido, a agulha fica parada.
import { Norte } from './Norte';

type Props = { texto?: string; comNorte?: boolean; /** Sobre o palco escuro: texto claro. */ sobreEscuro?: boolean };

export function Carregando({ texto = 'Procurando unidades perto de você...', comNorte = false, sobreEscuro = false }: Props) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-8 text-center">
      {comNorte ? (
        <Norte estado="pensando" tamanho={120} decorativo />
      ) : (
        <svg width="72" height="72" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="var(--c-superficie)" stroke="var(--c-marinho)" strokeWidth="3" />
          <g fill="var(--c-texto-sec)" fontSize="8" fontWeight="700" textAnchor="middle" fontFamily="var(--font-texto)">
            <text x="32" y="12">N</text>
            <text x="54" y="35">L</text>
            <text x="32" y="58">S</text>
            <text x="10" y="35">O</text>
          </g>
          <g className="bussola-agulha">
            <polygon points="32,13 35.5,32 28.5,32" fill="#F2A541" />
            <polygon points="32,51 35.5,32 28.5,32" fill="#C97F1C" opacity="0.6" />
            <circle cx="32" cy="32" r="3" fill="var(--c-superficie)" stroke="var(--c-marinho)" strokeWidth="1.6" />
          </g>
        </svg>
      )}
      <p className={`font-medium ${sobreEscuro ? 'text-texto-noite-sec' : 'text-texto-sec'}`}>{texto}</p>
    </div>
  );
}
