// Botão do design system. Vira <a> quando recebe href (ex.: tel:192), senão é <button>.
// Todos têm no mínimo 44 px de altura (alvo de toque) e uma leve "pressão" ao clicar (microinteração).
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Variante = 'primario' | 'secundario' | 'fantasma' | 'urgencia';

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-pilula px-5 py-2 font-semibold no-underline ' +
  'transition-[scale,translate,background-color,box-shadow] duration-150 ease-out active:scale-[0.97] ' +
  'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 select-none';

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-azul text-sobre-azul shadow-cartao hover:shadow-elevada hover:-translate-y-px',
  secundario: 'border border-borda bg-superficie text-azul-texto hover:bg-superficie-2',
  fantasma: 'text-azul-texto hover:bg-superficie-2',
  urgencia: 'bg-urgencia text-sobre-escuro shadow-cartao hover:shadow-elevada hover:-translate-y-px text-lg',
};

type Comum = { variante?: Variante; icone?: ReactNode; children: ReactNode; className?: string };
type ComoBotao = Comum & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type ComoLink = Comum & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function Botao(props: ComoBotao | ComoLink) {
  const { variante = 'primario', icone, children, className = '', ...resto } = props;
  const classes = `${BASE} ${VARIANTES[variante]} ${className}`;
  const conteudo = (
    <>
      {icone && <span aria-hidden="true" className="inline-flex">{icone}</span>}
      <span>{children}</span>
    </>
  );
  if ('href' in resto && resto.href !== undefined) {
    return (
      <a className={classes} {...(resto as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {conteudo}
      </a>
    );
  }
  return (
    <button type="button" className={classes} {...(resto as ButtonHTMLAttributes<HTMLButtonElement>)}>
      {conteudo}
    </button>
  );
}
