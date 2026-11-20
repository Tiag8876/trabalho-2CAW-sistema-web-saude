// Moldura de todas as telas: selo acadêmico, cabeçalho, conteúdo, linha da fonte, rodapé completo e a faixa
// fixa com o SAMU 192. Assim nenhuma tela esquece os avisos obrigatórios do enunciado.
// O cabeçalho é escuro e translúcido (o "palco" da marca) e fica preso no topo ao rolar.
import type { ReactNode } from 'react';
import { Link } from 'wouter';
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
      className="no-escuro inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-pilula px-3 text-sm font-semibold text-texto-noite transition-colors hover:bg-white/10"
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
      {/* No celular o texto fica só para leitor de tela; a partir de 640 px aparece ao lado do ícone. */}
      <span className="sr-only sm:not-sr-only">Modo escuro</span>
    </button>
  );
}

const LINKS = [
  { href: '/', texto: 'Início' },
  { href: '/sobre', texto: 'Sobre os dados' },
  { href: '/design', texto: 'Design system' },
];

export function LinhaFonte({ escuro = false }: { escuro?: boolean }) {
  const f = useFontes();
  if (f.estado === 'carregando') return <p className="h-5" aria-hidden="true" />;
  return (
    <p className={`text-sm ${escuro ? 'text-texto-noite-sec' : 'text-texto-sec'}`}>
      Fonte: CNES/Ministério da Saúde, atualizado em {formatarData(f.cnes)}; IBGE, atualizado em {formatarData(f.ibge)}.{' '}
      <Link href="/sobre" className={`font-semibold ${escuro ? 'text-[#8FD0FF]' : ''}`}>
        Sobre os dados
      </Link>
    </p>
  );
}

function Rodape() {
  return (
    <footer className="palco no-escuro relative overflow-hidden" aria-labelledby="titulo-rodape">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-28 pt-16 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Logo tamanho={44} sobreEscuro />
            <p id="titulo-rodape" className="font-titulo text-2xl font-extrabold text-white">
              Bússola <span className="text-[#8FD0FF]">SUS</span>
            </p>
          </div>
          <p className="mt-4 max-w-sm text-texto-noite-sec">
            Um guia para encontrar a porta certa do SUS no estado do Rio de Janeiro, feito com dados abertos do Ministério da Saúde e do IBGE.
          </p>
          <p className="mt-6 inline-flex rounded-pilula border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-texto-noite">
            Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.
          </p>
        </div>
        <nav aria-label="Rodapé">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-texto-noite-sec">Navegue</h2>
          <ul className="mt-3 space-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold text-white no-underline hover:text-[#8FD0FF]">
                  {l.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-texto-noite-sec">Privacidade</h2>
          <p className="mt-3 text-texto-noite-sec">Sem login, sem cookies de rastreio, sem analytics. Sua localização, quando usada, fica no seu aparelho.</p>
          <div className="mt-5">
            <LinhaFonte escuro />
          </div>
        </div>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const f = useFontes();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded-campo bg-azul px-4 py-2 font-semibold text-sobre-azul focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>
      <header className="no-escuro sticky top-0 z-40 border-b border-white/10 bg-[#04182A]/95 text-texto-noite backdrop-blur-xl">
        <p className="border-b border-white/5 bg-[#03111D] px-3 py-1 text-center text-[11px] font-medium leading-snug text-texto-noite sm:py-1.5 sm:text-[13px]">
          Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.
        </p>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1 sm:py-2.5">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-campo text-white no-underline">
            <Logo tamanho={34} sobreEscuro />
            <span className="font-titulo text-lg font-extrabold tracking-tight sm:text-xl">
              Bússola <span className="text-[#8FD0FF]">SUS</span>
            </span>{' '}
            <span className="rounded-pilula border border-white/15 bg-white/10 px-2 py-0.5 text-xs font-bold text-texto-noite">RJ</span>
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            <Link
              href="/sobre"
              className="hidden min-h-11 items-center rounded-pilula px-3 text-sm font-semibold text-texto-noite no-underline transition-colors hover:bg-white/10 sm:inline-flex"
            >
              Sobre os dados
            </Link>
            <BotaoTema />
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="w-full flex-1 outline-none">
        {(f.modo === 'offline' || f.contemTeste) && (
          <div className="mx-auto max-w-6xl space-y-2 px-4 pt-4">
            {f.modo === 'offline' && <AvisoOffline data={f.cnes} />}
            {f.contemTeste && <AvisoTeste />}
          </div>
        )}
        {children}
      </main>
      <Rodape />
      {/* Faixa fixa obrigatória: aviso e SAMU 192 sempre à vista. */}
      <aside aria-label="Aviso de emergência" className="no-escuro fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#04182A]/90 backdrop-blur-xl">
        <p className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 py-1.5 text-center text-xs leading-snug text-texto-noite sm:py-2 sm:text-sm">
          <span>Informativo. Não substitui atendimento de saúde.</span>{' '}
          <span>
            Emergência:{' '}
            <a href="tel:192" className="inline-flex min-h-8 items-center rounded-pilula bg-urgencia px-2.5 font-extrabold text-sobre-escuro no-underline">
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
  return <div className={`mx-auto w-full max-w-6xl px-4 ${className}`}>{children}</div>;
}
