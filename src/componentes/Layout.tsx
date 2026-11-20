// Moldura de todas as telas: selo acadêmico, cabeçalho, conteúdo, linha da fonte dos dados e rodapé fixo
// com o SAMU 192. Assim nenhuma tela esquece os avisos obrigatórios do enunciado.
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
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-pilula px-3 text-sm font-medium text-texto hover:bg-superficie-2"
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

function LinhaFonte() {
  const f = useFontes();
  if (f.estado === 'carregando') return <p className="h-5" aria-hidden="true" />;
  return (
    <p className="text-sm text-texto-sec">
      Fonte: CNES/Ministério da Saúde, atualizado em {formatarData(f.cnes)}; IBGE, atualizado em {formatarData(f.ibge)}.{' '}
      <Link href="/sobre" className="font-medium">
        Sobre os dados
      </Link>
    </p>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const f = useFontes();
  return (
    <div className="flex min-h-dvh flex-col pb-16">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-campo bg-azul px-4 py-2 font-semibold text-sobre-azul focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-borda bg-superficie/80 backdrop-blur">
        <p className="bg-marinho px-4 py-1.5 text-center text-xs font-medium text-sobre-escuro sm:text-sm">
          Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.
        </p>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <Link href="/" className="flex min-h-11 items-center gap-2 rounded-campo text-texto no-underline">
            <Logo tamanho={36} />
            <span className="font-titulo text-lg font-bold tracking-tight">
              Bússola <span className="text-azul-texto">SUS</span>
            </span>{' '}
            <span className="rounded-pilula bg-superficie-2 px-2 py-0.5 text-xs font-semibold text-texto-sec">RJ</span>
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            <Link href="/sobre" className="hidden min-h-11 items-center rounded-pilula px-3 text-sm font-medium text-texto no-underline hover:bg-superficie-2 sm:inline-flex">
              Sobre os dados
            </Link>
            <BotaoTema />
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 outline-none sm:py-10">
        {(f.modo === 'offline' || f.contemTeste) && (
          <div className="mb-6 space-y-2">
            {f.modo === 'offline' && <AvisoOffline data={f.cnes} />}
            {f.contemTeste && <AvisoTeste />}
          </div>
        )}
        {children}
        <div className="mt-10 border-t border-borda pt-4">
          <LinhaFonte />
        </div>
      </main>
      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-borda bg-superficie/95 backdrop-blur">
        <p className="mx-auto max-w-5xl px-4 py-2.5 text-center text-sm text-texto">
          Informativo. Não substitui atendimento de saúde. Emergência:{' '}
          <a href="tel:192" className="font-bold text-urgencia-texto">
            SAMU 192
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
