// Tela inicial: um "palco" noturno com a paisagem do litoral, o Norte acenando e a busca de município;
// depois os números reais da rede, as portas do SUS ilustradas, o mapa do estado aceso, como funciona,
// o convite para conversar com o Norte e a faixa de urgência. Os números vêm da /api (CNES e IBGE).
// O que ainda não está pronto aparece marcado como "em breve", sem fingir que já funciona.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Norte } from '../componentes/Norte';
import { FaixaUrgencia } from '../componentes/FaixaUrgencia';
import { IconeCategoria } from '../componentes/IconeCategoria';
import { BuscaMunicipio } from '../componentes/BuscaMunicipio';
import { Contador } from '../componentes/Contador';
import { Carregando } from '../componentes/Carregando';
import { Aurora, CeuEstrelado, Litoral, RosaGigante } from '../componentes/Cenario';
import { IlustracaoCAPS, IlustracaoHospital, IlustracaoMaternidade, IlustracaoQuestionario, IlustracaoUBS, IlustracaoUPA } from '../componentes/Ilustracoes';
import type { Categoria } from '../dominio/categorias';
import { rotaApi } from '../dominio/teste';
import { useRevelar } from '../ganchos/useRevelar';
import { formatarData } from '../util/datas';
import resumoEmbutido from '../../data/amostra/cnes_resumo_rj.json';

const MapaEstado = lazy(() => import('../componentes/MapaEstado'));

type Resumo = Omit<typeof resumoEmbutido, 'fonte'> & { modo: 'carregando' | 'online' | 'offline' };

// Busca os totais da rede; se a API falhar, usa a cópia real embutida (plano B do front).
function useResumo(): Resumo {
  // Enquanto a API não responde, os números da cópia embutida aparecem, mas a linha da fonte espera.
  const [resumo, setResumo] = useState<Resumo>({ ...resumoEmbutido, modo: 'carregando' });
  useEffect(() => {
    const controle = new AbortController();
    fetch(rotaApi('/api/resumo'), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => setResumo({ ...d, atualizado_em: d.fonte?.atualizado_em ?? resumoEmbutido.atualizado_em }))
      .catch((e) => e.name !== 'AbortError' && setResumo({ ...resumoEmbutido, modo: 'offline' }));
    return () => controle.abort();
  }, []);
  return resumo;
}

// Só monta o conteúdo (e baixa os dados dele) quando a pessoa se aproxima desta parte da página.
function SobDemanda({ children, altura }: { children: ReactNode; altura: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return setVisivel(true);
    const obs = new IntersectionObserver(([e]) => e.isIntersecting && (setVisivel(true), obs.disconnect()), { rootMargin: '600px 0px' });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} style={visivel ? undefined : { minHeight: altura }}>
      {visivel ? children : null}
    </div>
  );
}

const PORTAS: { categoria: Categoria | null; titulo: string; texto: string; ilustracao: ReactNode; tom: string }[] = [
  {
    categoria: 'ubs',
    titulo: 'UBS, o posto do bairro',
    texto: 'Consultas, vacinas, pré-natal, curativos e acompanhamento do dia a dia. É a porta de entrada do SUS.',
    ilustracao: <IlustracaoUBS />,
    tom: 'from-[#E3F3EC] to-[#F4FBF7] escuro:from-[#0F3428] escuro:to-[#0F2332]',
  },
  {
    categoria: 'upa',
    titulo: 'UPA, a urgência',
    texto: 'Para o que não pode esperar a consulta: febre alta, cortes, dor forte, crise de asma.',
    ilustracao: <IlustracaoUPA />,
    tom: 'from-[#FBEAE3] to-[#FDF6F3] escuro:from-[#3A1A10] escuro:to-[#0F2332]',
  },
  {
    categoria: 'hospital',
    titulo: 'Hospital',
    texto: 'Casos graves, internação e cirurgias. Em emergência, o caminho mais rápido é chamar o SAMU 192.',
    ilustracao: <IlustracaoHospital />,
    tom: 'from-[#E1EFF9] to-[#F3F9FD] escuro:from-[#0E3550] escuro:to-[#0F2332]',
  },
  {
    categoria: 'caps',
    titulo: 'CAPS, saúde mental',
    texto: 'Acolhimento e cuidado em saúde mental, inclusive em momentos de crise.',
    ilustracao: <IlustracaoCAPS />,
    tom: 'from-[#EEE8F8] to-[#F8F5FC] escuro:from-[#2A1F44] escuro:to-[#0F2332]',
  },
  {
    categoria: 'maternidade',
    titulo: 'Maternidade',
    texto: 'Parto e cuidados da gestação. Aqui, são os hospitais com centro obstétrico registrado no CNES.',
    ilustracao: <IlustracaoMaternidade />,
    tom: 'from-[#FBE7F0] to-[#FDF5F9] escuro:from-[#3D1A2C] escuro:to-[#0F2332]',
  },
  {
    categoria: null,
    titulo: 'Não sabe qual?',
    texto: 'Responda algumas perguntas rápidas e o Norte indica o tipo de unidade, sem fazer diagnóstico.',
    ilustracao: <IlustracaoQuestionario />,
    tom: 'from-[#FDF1DC] to-[#FEF9F0] escuro:from-[#3A2A0F] escuro:to-[#0F2332]',
  },
];

const PASSOS = [
  { titulo: 'Diga onde você está', texto: 'Município, CEP ou a localização do aparelho, que fica só com você.' },
  { titulo: 'Conte o que precisa', texto: 'Vacina, febre, pré-natal, saúde mental: o Norte indica a porta certa.' },
  { titulo: 'Siga a bússola', texto: 'Unidades mais próximas no mapa, com distância e o caminho até lá.' },
];

function Sobretitulo({ children, escuro = false }: { children: ReactNode; escuro?: boolean }) {
  return <p className={`sobretitulo ${escuro ? 'text-[#8FD0FF]' : ''}`}>{children}</p>;
}

export function Inicio() {
  const resumo = useResumo();
  const [selecionado, setSelecionado] = useState<number | null>(null);
  useRevelar();
  const fmt = new Intl.NumberFormat('pt-BR');

  const explorar = (id: number) => {
    setSelecionado(id);
    document.getElementById('mapa')?.scrollIntoView({ block: 'start' });
  };

  const numeros = [
    { valor: resumo.total, rotulo: 'unidades de saúde mapeadas', detalhe: 'UBS, UPAs, hospitais, CAPS, maternidades e policlínicas ativas' },
    { valor: resumo.municipios, rotulo: 'municípios cobertos', detalhe: 'todo o estado do Rio de Janeiro' },
    { valor: resumo.abertas_24h, rotulo: 'abertas 24 horas', detalhe: 'segundo o turno informado ao CNES' },
    { valor: resumo.atende_sus, rotulo: 'com atendimento pelo SUS', detalhe: 'atendimento ambulatorial SUS declarado' },
  ];

  return (
    <>
      {/* ---------------- Palco: abertura da página ---------------- */}
      <section
        className="palco grao no-escuro relative isolate overflow-hidden"
        aria-labelledby="titulo-inicio"
        style={{ ['--c-norte-traco' as string]: '#8fc4e8' }}
      >
        <Aurora />
        <CeuEstrelado />
        <RosaGigante className="absolute -right-40 top-1/2 h-[760px] w-[760px] -translate-y-1/2 opacity-70 sm:-right-24" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 pb-60 pt-12 sm:pb-72 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr]">
          {/* min-w-0: deixa a coluna encolher no celular (sem isso o campo de busca empurra a página para o lado). */}
          <div className="aparecer min-w-0">
            <p className="inline-flex items-center gap-2 rounded-pilula border border-white/15 bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-texto-noite backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#5FD3A4] shadow-[0_0_12px_#5FD3A4]" aria-hidden="true" />
              {fmt.format(resumo.municipios)} municípios do estado do Rio
            </p>
            <h1 id="titulo-inicio" className="titulo-display mt-5 text-white">
              Encontre o <span className="texto-degrade">caminho certo</span> no SUS.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-texto-noite-sec sm:text-xl">
              Descubra qual tipo de unidade procurar e onde ela fica. Sem cadastro, sem complicação, com dados oficiais.
            </p>
            <div className="mt-8 max-w-xl">
              <BuscaMunicipio aoEscolher={(m) => explorar(m.id)} />
              <p className="mt-3 text-sm text-texto-noite-sec">Em breve: busca por CEP e pela sua localização.</p>
            </div>
            <ul className="mt-8 flex flex-wrap gap-2 text-sm text-texto-noite">
              {['Dados oficiais do CNES e do IBGE', 'Sem login e sem rastreio', `Atualizado em ${formatarData(resumo.atualizado_em)}`].map((t) => (
                <li key={t} className="inline-flex items-center gap-2 rounded-pilula border border-white/10 bg-white/5 px-3 py-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#5FD3A4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 5 5L20 7" />
                  </svg>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto hidden h-[420px] w-full max-w-[420px] lg:block" aria-hidden="true">
            <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(242,165,65,0.35),transparent_65%)] blur-2xl" />
            <div className="absolute inset-[6%] rounded-full border border-white/10" />
            <div className="absolute inset-[20%] rounded-full border border-dashed border-white/15" />
            <div className="flutuar absolute inset-0 flex items-center justify-center">
              <Norte estado="acenando" tamanho={300} seguirCursor decorativo />
            </div>
            {/* Cartões de vidro flutuando em volta do Norte, com números reais. */}
            <div className="vidro flutuar absolute left-0 top-10 rounded-cartao px-4 py-3" style={{ animationDelay: '-2s' }}>
              <p className="flex items-center gap-2 text-sm text-texto-noite">
                <IconeCategoria categoria="ubs" tamanho={18} /> UBS e postos
              </p>
              <p className="font-titulo text-2xl font-extrabold text-white">{fmt.format(resumo.por_categoria.ubs)}</p>
            </div>
            <div className="vidro flutuar absolute -right-4 top-32 rounded-cartao px-4 py-3" style={{ animationDelay: '-4s' }}>
              <p className="flex items-center gap-2 text-sm text-texto-noite">
                <IconeCategoria categoria="caps" tamanho={18} /> CAPS
              </p>
              <p className="font-titulo text-2xl font-extrabold text-white">{fmt.format(resumo.por_categoria.caps)}</p>
            </div>
            <div className="vidro flutuar absolute bottom-6 left-8 rounded-cartao px-4 py-3" style={{ animationDelay: '-1s' }}>
              <p className="flex items-center gap-2 text-sm text-texto-noite">
                <IconeCategoria categoria="maternidade" tamanho={18} /> Maternidades
              </p>
              <p className="font-titulo text-2xl font-extrabold text-white">{fmt.format(resumo.por_categoria.maternidade)}</p>
            </div>
          </div>
        </div>
        {/* No celular o Norte aparece menor, entre o texto e a paisagem. */}
        <div className="pointer-events-none absolute bottom-36 right-3 lg:hidden" aria-hidden="true">
          <Norte estado="acenando" tamanho={118} decorativo />
        </div>
        <Litoral />
      </section>

      {/* ---------------- Números reais ---------------- */}
      <section aria-labelledby="titulo-numeros" className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 sm:-mt-20">
        <h2 id="titulo-numeros" className="sr-only">
          A rede de saúde do estado em números
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {numeros.map((n, i) => (
            <li
              key={n.rotulo}
              data-revelar
              style={{ ['--atraso' as string]: `${i * 0.08}s` }}
              className="rounded-painel border border-borda bg-superficie p-4 shadow-elevada sm:p-6"
            >
              <p className="font-titulo text-[1.9rem] font-extrabold leading-none tracking-tight text-texto sm:text-5xl">
                <Contador valor={n.valor} />
              </p>
              <p className="mt-2 font-semibold text-texto">{n.rotulo}</p>
              <p className="mt-1 hidden text-sm text-texto-sec sm:block">{n.detalhe}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 min-h-5 text-right text-sm text-texto-sec" aria-live="polite">
          {resumo.modo !== 'carregando' && (
            <>
              Fonte: CNES/Ministério da Saúde, atualizado em {formatarData(resumo.atualizado_em)}
              {resumo.modo === 'offline' ? ' (modo offline)' : ''}.
            </>
          )}
        </p>
      </section>

      {/* ---------------- As portas do SUS ---------------- */}
      <section aria-labelledby="titulo-portas" className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <div data-revelar className="max-w-2xl">
          <Sobretitulo>Qual porta procurar</Sobretitulo>
          <h2 id="titulo-portas" className="mt-3 font-titulo text-4xl font-extrabold tracking-tight sm:text-5xl">
            Cada necessidade tem a sua porta no SUS.
          </h2>
          <p className="mt-4 text-lg text-texto-sec">Ir ao lugar certo poupa tempo e deixa a urgência livre para quem precisa dela agora.</p>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PORTAS.map((p, i) => (
            <li
              key={p.titulo}
              data-revelar
              style={{ ['--atraso' as string]: `${(i % 3) * 0.08}s` }}
              className={`cartao-vivo group relative flex flex-col overflow-hidden rounded-painel border border-borda bg-gradient-to-b ${p.tom} p-6 shadow-cartao`}
            >
              <div className="-mx-2 -mt-2 mb-2">{p.ilustracao}</div>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-titulo text-2xl font-extrabold tracking-tight">{p.titulo}</h3>
                {p.categoria ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-pilula border border-borda bg-superficie px-2.5 py-1 text-sm font-bold tabular-nums">
                    <IconeCategoria categoria={p.categoria} tamanho={16} />
                    {fmt.format(resumo.por_categoria[p.categoria])}
                    <span className="sr-only">unidades no estado</span>
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 rounded-pilula bg-aviso-fundo px-2.5 py-1 text-xs font-bold text-aviso-texto">Em breve</span>
                )}
              </div>
              <p className="mt-2 text-texto-sec">{p.texto}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-texto-sec">
          O número ao lado de cada porta é a quantidade dessas unidades ativas no estado, segundo o CNES. Também há {fmt.format(resumo.por_categoria.policlinica)}{' '}
          policlínicas, para consultas com especialistas.
        </p>
      </section>

      {/* ---------------- Mapa do estado ---------------- */}
      <section
        id="mapa"
        aria-labelledby="titulo-mapa"
        className="palco grao no-escuro relative isolate overflow-hidden"
        style={{ ['--c-norte-traco' as string]: '#8fc4e8' }}
      >
        <Aurora />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <div data-revelar className="max-w-2xl">
            <Sobretitulo escuro>O mapa da rede</Sobretitulo>
            <h2 id="titulo-mapa" className="mt-3 font-titulo text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              O SUS do Rio, ponto a ponto.
            </h2>
            <p className="mt-4 text-lg text-texto-noite-sec">
              Cada ponto é uma unidade de saúde real. Toque num município para ver quantas unidades ele tem e quantas há para cada 10 mil moradores.
            </p>
          </div>
          <div className="mt-10">
            <SobDemanda altura={560}>
              <Suspense fallback={<Carregando texto="Preparando o mapa..." sobreEscuro />}>
                <MapaEstado selecionadoId={selecionado} aoSelecionar={setSelecionado} />
              </Suspense>
            </SobDemanda>
          </div>
        </div>
      </section>

      {/* ---------------- Como funciona ---------------- */}
      <section aria-labelledby="titulo-como" className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
        <div data-revelar className="max-w-2xl">
          <Sobretitulo>Como funciona</Sobretitulo>
          <h2 id="titulo-como" className="mt-3 font-titulo text-4xl font-extrabold tracking-tight sm:text-5xl">
            Três passos até a porta certa.
          </h2>
        </div>
        <div data-revelar className="relative mt-12">
          {/* Rota tracejada que se desenha ligando os passos (só na tela larga). */}
          <svg className="absolute left-0 top-10 hidden h-24 w-full lg:block" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="linha-rota" pathLength={1} d="M120 50 C 260 -10, 380 110, 500 50 S 760 -10, 880 50" fill="none" stroke="var(--c-agulha)" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <ol className="relative grid gap-6 lg:grid-cols-3">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="relative grid grid-cols-[auto_1fr] items-center gap-x-4 rounded-painel border border-borda bg-superficie p-5 shadow-cartao sm:p-6 lg:block">
                <span className="row-span-2 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#1B6CA8] to-[#0B3C5D] font-titulo text-xl font-extrabold text-sobre-escuro shadow-[0_10px_24px_-10px_rgba(11,60,93,0.8)] lg:h-14 lg:w-14 lg:text-2xl">
                  {i + 1}
                </span>
                <h3 className="font-titulo text-xl font-extrabold tracking-tight lg:mt-4 lg:text-2xl">{p.titulo}</h3>
                <p className="mt-1 text-texto-sec lg:mt-2">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Conheça o Norte ---------------- */}
      <section aria-labelledby="titulo-norte" className="mx-auto max-w-6xl px-4 pb-20 sm:pb-28">
        <div className="grid items-center gap-10 overflow-hidden rounded-[32px] border border-borda bg-gradient-to-br from-[#E8F3FA] via-superficie to-[#E3F3EC] p-6 shadow-cartao escuro:from-[#0E3550] escuro:via-superficie escuro:to-[#12382C] sm:p-10 lg:grid-cols-2">
          <div data-revelar>
            <Sobretitulo>Conheça o Norte</Sobretitulo>
            <h2 id="titulo-norte" className="mt-3 font-titulo text-4xl font-extrabold tracking-tight sm:text-5xl">
              Um guia de bolso que não pede seus dados.
            </h2>
            <p className="mt-4 text-lg text-texto-sec">
              O Norte conversa por botões, explica cada tipo de unidade, tira dúvidas comuns sobre o SUS com fonte oficial e chama o SAMU 192 quando é urgente. Tudo
              roda no seu navegador: nada do que você digita sai daqui.
            </p>
            <span className="mt-6 inline-flex rounded-pilula bg-aviso-fundo px-3 py-1 text-sm font-bold text-aviso-texto">Chega em breve</span>
          </div>
          {/* Prévia ilustrativa da conversa (não é interativa ainda). */}
          <figure data-revelar style={{ ['--atraso' as string]: '0.1s' }} className="relative mx-auto w-full max-w-sm">
            <div className="rounded-[28px] border border-borda bg-superficie p-4 shadow-elevada">
              <div className="flex items-center gap-3 border-b border-borda pb-3">
                <div className="rounded-full bg-superficie-2 p-1">
                  <Norte estado="parado" tamanho={44} decorativo />
                </div>
                <div>
                  <p className="font-bold">Norte</p>
                  <p className="text-xs text-texto-sec">Guia da Bússola SUS</p>
                </div>
              </div>
              <div className="space-y-2.5 py-4 text-[15px]">
                <p className="max-w-[85%] rounded-2xl rounded-tl-md bg-superficie-2 px-3.5 py-2.5">Oi! Eu sou o Norte. Como posso te ajudar hoje?</p>
                <p className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md bg-azul px-3.5 py-2.5 text-sobre-azul">Preciso tomar vacina</p>
                <p className="max-w-[85%] rounded-2xl rounded-tl-md bg-superficie-2 px-3.5 py-2.5">
                  Vacina é na <strong>UBS</strong>, o posto do bairro. Quer que eu mostre as mais perto de você?
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {['Sim, mostrar', 'O que é UBS?', 'É urgente'].map((b) => (
                    <span key={b} className="rounded-pilula border border-azul px-3 py-1.5 text-sm font-semibold text-azul-texto">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
              <p className="rounded-cartao bg-aviso-fundo px-3 py-2 text-xs text-aviso-texto">Não digite nome, CPF ou dados pessoais.</p>
            </div>
            <figcaption className="mt-3 text-center text-sm text-texto-sec">Prévia ilustrativa da conversa com o Norte.</figcaption>
          </figure>
        </div>
      </section>

      {/* ---------------- Urgência ---------------- */}
      <div className="mx-auto max-w-6xl px-4 pb-24">
        <div data-revelar>
          <FaixaUrgencia />
        </div>
      </div>
    </>
  );
}
