// Moldura de todas as telas: selo acadêmico, cabeçalho, conteúdo, linha da fonte, rodapé completo e a faixa
// fixa com o SAMU 192. Assim nenhuma tela esquece os avisos obrigatórios do enunciado.
// Tudo em papel claro; o cabeçalho fica preso no topo ao rolar e traz o SAMU 192 sempre à mão.
import type { ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Logo } from './Logo';
import { AvisoOffline, AvisoTeste } from './Avisos';
import { useFontes } from '../dominio/fontes';
import { useTema } from '../ganchos/useTema';
import { formatarData } from '../util/datas';

function BotaoTema() {
  const { tema, alternar } = useTema();
  const escuro = tema === 'escuro';
  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={escuro}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-pilula px-3 text-sm font-semibold text-texto transition-colors hover:bg-superficie-2"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {escuro ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
      <span className="sr-only lg:not-sr-only">Modo escuro</span>
    </button>
  );
}

// Filtro SVG do "traço à mão": desloca levemente as linhas com um ruído suave. Usado por logo, mascote,
// ilustrações e mapa (filter="url(#mao)"). Definido uma vez só, aqui.
function FiltroTraco() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="mao" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="1.6" />
      </filter>
    </svg>
  );
}

const LINKS = [
  { href: '/', texto: 'Início' },
  { href: '/sobre', texto: 'Sobre os dados' },
  { href: '/design', texto: 'Design system' },
];

export function LinhaFonte() {
  const f = useFontes();
  if (f.estado === 'carregando') return <p className="h-5" aria-hidden="true" />;
  return (
    <p className="text-sm text-texto-sec">
      Fonte: CNES/Ministério da Saúde, atualizado em {formatarData(f.cnes)}; IBGE, atualizado em {formatarData(f.ibge)}.{' '}
      <Link href="/sobre" className="font-semibold">
        Sobre os dados
      </Link>
    </p>
  );
}

function Rodape() {
  return (
    <footer className="rota-tracejada mt-8 bg-superficie-2" aria-labelledby="titulo-rodape">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-24 pt-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Logo tamanho={40} />
            <p id="titulo-rodape" className="font-titulo text-2xl">
              Bússola SUS
            </p>
          </div>
          <p className="mt-3 max-w-sm text-texto-sec">
            Um guia de bolso para achar a porta certa do SUS no estado do Rio de Janeiro, feito com dados abertos do Ministério da Saúde e do IBGE.
          </p>
          <p className="mt-4 text-sm text-texto-sec">Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.</p>
        </div>
        <nav aria-label="Rodapé">
          <h2 className="sobretitulo">Navegue</h2>
          <ul className="mt-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold text-texto no-underline hover:underline">
                  {l.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="sobretitulo">Privacidade</h2>
          <p className="mt-2 text-texto-sec">Sem login, sem cookies de rastreio, sem analytics. Sua localização, quando usada, fica no seu aparelho.</p>
          <div className="mt-4">
            <LinhaFonte />
          </div>
        </div>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [rota] = useLocation();
  const f = useFontes();
  return (
    <div className="flex min-h-dvh flex-col">
      <FiltroTraco />
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded-campo bg-azul px-4 py-2 font-semibold text-sobre-azul focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>
      {/* No celular de tela baixa, na tela do mapa, o cabeçalho sai: o logo vai para o lado da busca e o tema fica nas outras páginas. */}
      <header className={`sticky top-0 z-40 border-b border-borda bg-fundo/95 backdrop-blur ${rota === '/' ? 'baixa:hidden' : ''}`}>
        {/* No celular o selo não ocupa o topo (o mapa precisa do espaço): ele aparece no rodapé da página. */}
        <p className="hidden border-b border-dashed border-borda bg-superficie-2 px-3 py-1 text-center text-xs text-texto-sec sm:block">
          Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.
        </p>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-0 sm:py-2.5">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-campo text-texto no-underline">
            <Logo tamanho={30} />
            <span className="font-titulo text-lg sm:text-xl">Bússola SUS</span>{' '}
            <span className="rounded-pilula border border-borda px-2 py-0.5 text-xs font-bold text-texto-sec">RJ</span>
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            <Link
              href="/sobre"
              className="hidden min-h-11 items-center rounded-pilula px-3 text-sm font-semibold text-texto no-underline hover:bg-superficie-2 sm:inline-flex"
            >
              Sobre os dados
            </Link>
            <BotaoTema />
            <a
              href="tel:192"
              className="hidden min-h-10 items-center gap-1.5 rounded-pilula border-[1.5px] border-urgencia px-3 text-sm font-extrabold text-urgencia-texto no-underline hover:bg-urgencia-fundo sm:inline-flex"
            >
              SAMU 192
            </a>
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="w-full flex-1 outline-none">
        {(f.modo === 'offline' || f.contemTeste) && (
          <div className="mx-auto max-w-7xl sm:space-y-2 sm:px-4 sm:pt-4">
            {f.modo === 'offline' && <AvisoOffline data={f.cnes} />}
            {f.contemTeste && <AvisoTeste />}
          </div>
        )}
        {children}
      </main>
      <Rodape />
      {/* Faixa fixa obrigatória: aviso e SAMU 192 sempre à vista. */}
      <aside aria-label="Aviso de emergência" data-faixa-fixa className="fixed inset-x-0 bottom-0 z-40 border-t border-borda bg-fundo/95 backdrop-blur">
        <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-1.5 px-2 py-1 text-center text-[10.5px] leading-tight baixa:py-0.5 baixa:text-[10px] text-texto-sec sm:gap-x-2 sm:py-1.5 sm:text-sm">
          <span>Informativo. Não substitui atendimento de saúde.</span>{' '}
          <span>
            Emergência:{' '}
            <a href="tel:192" className="font-extrabold text-urgencia-texto">
              SAMU 192
            </a>
            <span>.</span>
          </span>
        </p>
      </aside>
    </div>
  );
}

/** Contêiner padrão do conteúdo das páginas internas. */
export function Conteiner({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 ${className}`}>{children}</div>;
}
