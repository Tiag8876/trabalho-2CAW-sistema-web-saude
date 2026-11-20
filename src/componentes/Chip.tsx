// Chip de filtro: um botão que liga e desliga (aria-pressed diz ao leitor de tela se está marcado).
// Marcado, ganha fundo escuro E um sinal de "✓": a diferença não depende só da cor.
import type { ReactNode } from 'react';

type Props = { marcado: boolean; aoAlternar: () => void; children: ReactNode; icone?: ReactNode };

export function Chip({ marcado, aoAlternar, children, icone }: Props) {
  return (
    <button
      type="button"
      aria-pressed={marcado}
      onClick={aoAlternar}
      className={
        'inline-flex min-h-11 items-center gap-2 rounded-pilula border px-4 text-sm font-medium transition-[scale,background-color] duration-150 active:scale-[0.97] ' +
        (marcado ? 'border-marinho bg-marinho text-sobre-escuro' : 'border-borda bg-superficie text-texto hover:bg-superficie-2')
      }
    >
      {icone && <span aria-hidden="true" className="inline-flex">{icone}</span>}
      {children}
      {marcado && <span aria-hidden="true">✓</span>}
    </button>
  );
}
