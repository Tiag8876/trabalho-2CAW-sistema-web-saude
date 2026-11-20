// Estados de "vazio" e "erro": o Norte preocupado, uma ilustração própria e sempre uma saída (botão de ação).
import type { ReactNode } from 'react';
import { Norte } from './Norte';

// Ilustração do vazio: um caminho tracejado que termina num pin sem nada dentro.
function IlustracaoVazio() {
  return (
    <svg width="140" height="56" viewBox="0 0 140 56" aria-hidden="true">
      <path d="M6 46 C30 46 34 18 62 22 S100 44 118 22" fill="none" stroke="var(--c-borda)" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
      <path d="M118 4c6 0 10 4.4 10 10 0 7-10 16-10 16s-10-9-10-16c0-5.6 4-10 10-10Z" fill="none" stroke="var(--c-texto-sec)" strokeWidth="2.5" />
      <circle cx="6" cy="46" r="4" fill="var(--c-texto-sec)" />
    </svg>
  );
}

// Ilustração do erro: um cabo desconectado (a ligação com os dados caiu).
function IlustracaoErro() {
  return (
    <svg width="140" height="56" viewBox="0 0 140 56" aria-hidden="true">
      <path d="M4 30 H48" stroke="var(--c-texto-sec)" strokeWidth="3" strokeLinecap="round" />
      <rect x="48" y="20" width="16" height="20" rx="3" fill="var(--c-texto-sec)" />
      <path d="M64 25 H70 M64 35 H70" stroke="var(--c-texto-sec)" strokeWidth="3" strokeLinecap="round" />
      <path d="M80 22 L86 30 L80 38" fill="none" stroke="var(--c-urgencia)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="94" y="20" width="16" height="20" rx="3" fill="none" stroke="var(--c-texto-sec)" strokeWidth="3" />
      <path d="M110 30 H136" stroke="var(--c-texto-sec)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type Props = {
  titulo: string;
  texto: ReactNode;
  acao?: ReactNode;
  /** Quando o estado é a página inteira (ex.: página não encontrada), o título vira o h1 da página. */
  tituloPrincipal?: boolean;
};

function Estado({ titulo, texto, acao, ilustracao, tituloPrincipal = false }: Props & { ilustracao: ReactNode }) {
  const Titulo = tituloPrincipal ? 'h1' : 'h2';
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <Norte estado="preocupado" tamanho={112} decorativo />
      {ilustracao}
      <Titulo className="text-t3 font-bold">{titulo}</Titulo>
      <div className="max-w-prose text-texto-sec">{texto}</div>
      {acao && <div className="mt-2 flex flex-wrap justify-center gap-3">{acao}</div>}
    </div>
  );
}

export function EstadoVazio(props: Props) {
  return <Estado {...props} ilustracao={<IlustracaoVazio />} />;
}

export function EstadoErro(props: Props) {
  return (
    <div role="alert">
      <Estado {...props} ilustracao={<IlustracaoErro />} />
    </div>
  );
}
