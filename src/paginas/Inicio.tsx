// Tela inicial, no estilo "guia de bolso ilustrado": já na primeira tela, a busca e o mapa interativo do estado
// (escolher um município na busca destaca ele no mapa). Depois: as cinco portas do SUS, os números da rede,
// como funciona, a prévia do chat do Norte e a faixa de urgência. Os números vêm da /api (CNES e IBGE).
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAlturaDaTela } from '../ganchos/useAlturaDaTela';
import { useFontes } from '../dominio/fontes';
import { useTelaLarga } from '../ganchos/useTelaLarga';
import { CLASSE_FOLHA, FolhaConvite } from '../componentes/FolhaConvite';
import { Norte } from '../componentes/Norte';
import { FaixaUrgencia } from '../componentes/FaixaUrgencia';
import { IconeCategoria } from '../componentes/IconeCategoria';
import { BuscaMunicipio } from '../componentes/BuscaMunicipio';
import { Contador } from '../componentes/Contador';
import { Carregando } from '../componentes/Carregando';
import { IlustracaoCAPS, IlustracaoHospital, IlustracaoMaternidade, IlustracaoUBS, IlustracaoUPA } from '../componentes/Ilustracoes';
import type { Categoria } from '../dominio/categorias';
import { rotaApi } from '../dominio/teste';
import { useRevelar } from '../ganchos/useRevelar';
import { formatarData } from '../util/datas';
import type { Alvo } from '../componentes/MapaUnidades';
import { useLocalizacao } from '../ganchos/useLocalizacao';
import resumoEmbutido from '../../data/amostra/cnes_resumo_rj.json';

// O código do mapa é um arquivo à parte. No celular o download começa já aqui (junto com a página),
// porque lá o mapa é a primeira tela; os dados das unidades também começam a vir cedo.
const importarMapa = () => import('../componentes/MapaUnidades');
if (typeof window !== 'undefined' && !window.matchMedia?.('(min-width: 1024px)').matches) void importarMapa();
const MapaUnidades = lazy(importarMapa);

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

const PORTAS: { categoria: Categoria; titulo: string; texto: string; ilustracao: ReactNode }[] = [
  { categoria: 'ubs', titulo: 'UBS', texto: 'Consultas, vacinas, pré-natal e acompanhamento do dia a dia. É a porta de entrada.', ilustracao: <IlustracaoUBS /> },
  { categoria: 'upa', titulo: 'UPA', texto: 'Urgência que não pode esperar a consulta: febre alta, cortes, dor forte.', ilustracao: <IlustracaoUPA /> },
  { categoria: 'hospital', titulo: 'Hospital', texto: 'Casos graves, internação e cirurgias. Em emergência, chame o SAMU 192.', ilustracao: <IlustracaoHospital /> },
  { categoria: 'caps', titulo: 'CAPS', texto: 'Acolhimento e cuidado em saúde mental, inclusive em momentos de crise.', ilustracao: <IlustracaoCAPS /> },
  { categoria: 'maternidade', titulo: 'Maternidade', texto: 'Parto e cuidados da gestação, em hospitais com centro obstétrico.', ilustracao: <IlustracaoMaternidade /> },
];

const PASSOS = [
  { titulo: 'Diga onde você está', texto: 'Município, CEP ou a localização do aparelho, que fica só com você.' },
  { titulo: 'Conte o que precisa', texto: 'Vacina, febre, pré-natal, saúde mental: o Norte indica a porta certa.' },
  { titulo: 'Siga o mapa', texto: 'As unidades mais próximas, com distância e o caminho até lá.' },
];

// Sublinhado âmbar "à mão" sob uma palavra do título.
function Grifo({ children }: { children: ReactNode }) {
  return (
    <span className="relative whitespace-nowrap">
      {children}
      <svg className="absolute -bottom-2 left-0 h-3 w-full" viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true">
        <path className="linha-rota" pathLength={1} d="M3 10 C40 4 80 13 120 7 S180 6 197 9" fill="none" stroke="#E8A33D" strokeWidth="5" strokeLinecap="round" filter="url(#mao)" />
      </svg>
    </span>
  );
}

// Setinha desenhada à mão ao lado do rótulo.
function Seta() {
  return (
    <svg width="44" height="24" viewBox="0 0 46 26" fill="none" stroke="var(--c-coral)" strokeWidth="2" strokeLinecap="round" filter="url(#mao)" aria-hidden="true">
      <path d="M2 6 C14 22 28 22 40 12" />
      <path d="M33 10 L41 11 L39 19" />
    </svg>
  );
}

export function Inicio() {
  const resumo = useResumo();
  const [alvo, setAlvo] = useState<Alvo>(null);
  // Ao carregar, o grifo do título já entra "desenhado" (ele usa a mesma animação da rota).
  const [grifado, setGrifado] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGrifado(true), 250);
    return () => window.clearTimeout(t);
  }, []);
  useRevelar();
  // Primeira seção com a altura exata da tela no computador (recalcula se os avisos do topo mudarem).
  const primeira = useRef<HTMLElement>(null);
  const fontes = useFontes();
  const alturaTela = useAlturaDaTela(primeira, `${fontes.modo}-${fontes.contemTeste}-${fontes.estado}`);
  // No celular o mapa É a primeira tela: monta na hora. No computador ele espera o navegador ficar livre,
  // para o título e a busca pintarem primeiro.
  const [montarMapa, setMontarMapa] = useState(() => !window.matchMedia?.('(min-width: 1024px)').matches);
  useEffect(() => {
    if (montarMapa) return;
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(() => setMontarMapa(true), { timeout: 1500 });
    else window.setTimeout(() => setMontarMapa(true), 300);
  }, [montarMapa]);
  const fmt = new Intl.NumberFormat('pt-BR');

  const local = useLocalizacao();
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const irAoMapa = () => {
  };
  // Município escolhido na busca: o mapa enquadra o município inteiro, com o contorno do IBGE.
  const escolher = (m: { id: number; nome: string }) => {
    setAviso(null);
    setAlvo({ tipo: 'municipio', id: m.id, nome: m.nome });
    irAoMapa();
  };
  // CEP: a API devolve o ponto (do CEP ou da rua, pelo OpenStreetMap; sem isso, o centro do município); o mapa mostra as unidades mais próximas.
  const buscarCep = async (cep: string) => {
    setAviso(null);
    setBuscandoCep(true);
    try {
      const r = await fetch(`/api/cep/${cep}`);
      const d = await r.json();
      if (!r.ok) return setAviso(d.erro ?? 'Não foi possível consultar esse CEP.');
      const c = d.dados;
      if (c.lat == null) return setAviso('Encontramos o CEP, mas não a posição dele. Tente pelo nome do município.');
      setAlvo({ tipo: 'ponto', lat: c.lat, lon: c.lon, rotulo: `CEP ${cep.slice(0, 5)}-${cep.slice(5)}`, origem: 'cep', aproximado: c.precisao === 'municipio' });
      irAoMapa();
    } catch {
      setAviso('Não foi possível consultar o CEP agora. Tente pelo nome do município.');
    } finally {
      setBuscandoCep(false);
    }
  };
  const usarLocalizacao = async () => {
    setAviso(null);
    const p = await local.pedir();
    if (p) {
      setAlvo({ tipo: 'ponto', lat: p.lat, lon: p.lon, rotulo: 'Você está aqui', origem: 'gps' });
      irAoMapa();
    }
  };

  const larga = useTelaLarga();
  // Celular, enquanto o código do mapa chega: fundo de papel com "Abrindo o mapa..." e a folha de baixo
  // já pronta para uso (o toque em "perto de mim" fica guardado e o mapa usa assim que montar).
  const esperaCelular = (
    <div className="relative h-full w-full overflow-hidden bg-superficie-2">
      <div className="grid h-[60%] place-items-center">
        <Carregando texto="Abrindo o mapa..." />
      </div>
      <div className={CLASSE_FOLHA}>
        <span className="mx-auto mb-1.5 block h-1 w-10 rounded-pilula bg-borda" aria-hidden="true" />
        <FolhaConvite aoLocalizar={usarLocalizacao} localizando={local.estado === 'pedindo'} />
        {/* Mesmo espaço da linha da fonte que o mapa mostra depois (evita a folha "pular" quando o mapa entra). */}
        <p className="mt-1 min-h-[13px] text-[10px] leading-tight text-texto-sec">Fonte: CNES/Ministério da Saúde.</p>
      </div>
    </div>
  );

  return (
    <>
      {/* ---------------- Celular: o mapa é a tela (busca, filtros e folha de baixo sobre ele) ---------------- */}
      {!larga && (
        <section id="mapa" ref={primeira} aria-labelledby="titulo-inicio" style={{ height: alturaTela ?? '78dvh' }} className="relative">
          <h1 id="titulo-inicio" className="sr-only">
            Bússola SUS: encontre no mapa a unidade de saúde do SUS mais perto de você, no estado do Rio de Janeiro
          </h1>
          {montarMapa ? (
            <Suspense fallback={esperaCelular}>
              <MapaUnidades
                modo="app"
                alvo={alvo}
                aviso={aviso}
                topo={<BuscaMunicipio compacta aoEscolher={escolher} aoBuscarCep={buscarCep} rotuloBotao={buscandoCep ? '...' : 'Buscar'} />}
              />
            </Suspense>
          ) : (
            esperaCelular
          )}
        </section>
      )}

      {/* ---------------- Computador: busca + mapa interativo lado a lado, na altura da tela ---------------- */}
      {larga && (
      <section
        ref={primeira}
        aria-labelledby="titulo-inicio"
        style={alturaTela ? { height: alturaTela } : undefined}
        className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-start gap-10 px-4 pb-16 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-stretch lg:gap-12 lg:pb-4 lg:pt-5"
      >
        <div className="min-w-0 lg:self-center" {...(grifado ? { 'data-revelado': '' } : {})}>
          <p className="sobretitulo flex items-center gap-2">
            Guia de bolso da saúde pública · RJ <Seta />
          </p>
          <h1 id="titulo-inicio" className="titulo-display mt-3">
            Qual <Grifo>porta</Grifo> do SUS você procura hoje?
          </h1>
          <p className="mt-5 max-w-lg text-lg text-texto-sec">
            Diga onde você está e o que precisa. A gente mostra o tipo de unidade certo e onde ela fica, nos {resumo.municipios} municípios do estado.
          </p>
          <div className="mt-7 max-w-xl">
            <BuscaMunicipio aoEscolher={escolher} aoBuscarCep={buscarCep} rotuloBotao={buscandoCep ? 'Buscando...' : 'Buscar'} />
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={usarLocalizacao}
                disabled={local.estado === 'pedindo'}
                className="inline-flex min-h-11 items-center gap-2 rounded-campo border-[1.5px] border-texto px-3.5 font-semibold transition-[scale] duration-150 active:scale-[0.97] disabled:opacity-60"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                </svg>
                {local.estado === 'pedindo' ? 'Localizando...' : 'Usar minha localização'}
              </button>
              <span className="text-sm text-texto-sec">Ela fica só no seu aparelho.</span>
            </div>
            <p className="mt-2 min-h-5 text-sm text-urgencia-texto" role="status" aria-live="polite">
              {aviso ?? local.erro ?? ''}
            </p>
          </div>
          <ul className="mt-6 flex flex-wrap gap-2 lg:[@media(max-height:780px)]:hidden" aria-label="As cinco portas do SUS">
            {PORTAS.map((p) => (
              <li key={p.categoria}>
                <a
                  href={`#porta-${p.categoria}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-pilula border-[1.5px] border-borda bg-superficie py-1.5 pl-2.5 pr-3.5 text-[15px] font-semibold text-texto no-underline transition-[scale,border-color] duration-150 hover:border-texto active:scale-[0.97]"
                >
                  <IconeCategoria categoria={p.categoria} tamanho={18} />
                  {p.titulo}
                </a>
              </li>
            ))}
          </ul>
          {/* O Norte ensina a usar o mapa ao lado (só na tela larga, onde o mapa está à direita). */}
          <div className="mt-8 hidden items-end gap-3 lg:flex [@media(max-height:900px)]:!hidden">
            <Norte estado="acenando" tamanho={92} seguirCursor decorativo />
            <p className="relative mb-6 max-w-[15rem] rounded-cartao border-[1.5px] border-borda bg-superficie px-3.5 py-2.5 text-sm text-texto-sec">
              Busque seu município ou aproxime o mapa e toque numa unidade para ver endereço, horário e como chegar. →
            </p>
          </div>
        </div>

        <div id="mapa" className="relative min-w-0 scroll-mt-24 lg:h-full lg:min-h-0">
          <h2 className="sr-only">Mapa interativo das unidades de saúde do estado</h2>
          {montarMapa ? (
            <Suspense fallback={<div className="impresso grid h-[520px] place-items-center rounded-campo sm:h-[600px] lg:h-full"><Carregando texto="Abrindo o mapa..." /></div>}>
              <MapaUnidades alvo={alvo} />
            </Suspense>
          ) : (
            <div className="impresso grid h-[520px] place-items-center rounded-campo sm:h-[600px] lg:h-full">
              <Carregando texto="Abrindo o mapa..." />
            </div>
          )}
        </div>
      </section>
      )}

      {/* ---------------- As cinco portas ---------------- */}
      <section aria-labelledby="titulo-portas" className="rota-tracejada">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:py-20">
          <div data-revelar className="max-w-2xl">
            <p className="sobretitulo">As cinco portas</p>
            <h2 id="titulo-portas" className="mt-2 text-[clamp(1.9rem,4vw,2.75rem)] leading-tight">
              Cada necessidade tem o seu lugar.
            </h2>
            <p className="mt-3 text-lg text-texto-sec">Ir ao lugar certo poupa tempo e deixa a urgência livre para quem precisa dela agora.</p>
          </div>
          <ul className="mt-10 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-5">
            {PORTAS.map((p, i) => (
              <li
                key={p.categoria}
                id={`porta-${p.categoria}`}
                data-revelar
                style={{ ['--atraso' as string]: `${i * 0.06}s` }}
                className="cartao-vivo relative flex scroll-mt-28 flex-col rounded-cartao border-[1.5px] border-borda bg-superficie p-5"
              >
                <div className="flex items-start justify-between">
                  {p.ilustracao}
                  <span className="text-sm font-semibold tracking-[0.1em] text-texto-sec">0{i + 1}</span>
                </div>
                <h3 className="mt-3 flex items-center gap-2 text-2xl">
                  <IconeCategoria categoria={p.categoria} tamanho={18} />
                  {p.titulo}
                </h3>
                <p className="mt-1.5 flex-1 text-[15px] text-texto-sec">{p.texto}</p>
                <p className="mt-4 border-t border-dashed border-borda pt-3 font-titulo text-3xl tabular-nums">
                  {fmt.format(resumo.por_categoria[p.categoria])} <span className="font-texto text-sm text-texto-sec">no estado</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-5 min-h-5 text-sm text-texto-sec" aria-live="polite">
            {resumo.modo !== 'carregando' && (
              <>
                Fonte: CNES/Ministério da Saúde, atualizado em {formatarData(resumo.atualizado_em)}
                {resumo.modo === 'offline' ? ' (modo offline)' : ''}. Também há {fmt.format(resumo.por_categoria.policlinica)} policlínicas,
                para consultas com especialistas.
              </>
            )}
          </p>
        </div>
      </section>

      {/* ---------------- Números da rede (estilo cartaz) ---------------- */}
      <section aria-labelledby="titulo-numeros" className="rota-tracejada bg-superficie-2">
        <div className="mx-auto max-w-7xl px-4 py-14">
          <h2 id="titulo-numeros" className="sobretitulo">
            A rede no estado, em números
          </h2>
          <dl className="mt-6 grid gap-8 sm:grid-cols-3">
            {[
              { valor: resumo.total, rotulo: 'unidades de saúde ativas', detalhe: 'UBS, UPAs, hospitais, CAPS, maternidades e policlínicas' },
              { valor: resumo.abertas_24h, rotulo: 'abertas 24 horas', detalhe: 'segundo o turno informado ao CNES' },
              { valor: resumo.atende_sus, rotulo: 'com atendimento pelo SUS', detalhe: 'atendimento ambulatorial SUS declarado' },
            ].map((n, i) => (
              <div key={n.rotulo} data-revelar style={{ ['--atraso' as string]: `${i * 0.08}s` }} className="border-l-[3px] border-agulha pl-4">
                <dt className="sr-only">{n.rotulo}</dt>
                <dd className="font-titulo text-[clamp(2.75rem,6vw,4rem)] leading-none tabular-nums">
                  <Contador valor={n.valor} />
                </dd>
                <dd className="mt-2 font-semibold">{n.rotulo}</dd>
                <dd className="text-sm text-texto-sec">{n.detalhe}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------------- Como funciona ---------------- */}
      <section aria-labelledby="titulo-como" className="rota-tracejada">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:py-20">
          <div data-revelar>
            <p className="sobretitulo">Como funciona</p>
            <h2 id="titulo-como" className="mt-2 text-[clamp(1.9rem,4vw,2.75rem)] leading-tight">
              Três passos até a porta certa.
            </h2>
          </div>
          <ol data-revelar className="relative mt-10 grid gap-8 lg:grid-cols-3">
            {/* Rota tracejada que se desenha ligando os passos (só na tela larga). */}
            <svg className="absolute left-10 top-6 hidden h-6 w-[calc(100%-5rem)] lg:block" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true">
              <path className="linha-rota" pathLength={1} d="M0 12 C 160 -4, 340 28, 500 12 S 840 -4, 1000 12" fill="none" stroke="var(--c-texto-sec)" strokeWidth="1.5" strokeDasharray="0.012 0.012" />
            </svg>
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="relative">
                <span className="relative grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-texto bg-fundo font-titulo text-xl">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-2xl">{p.titulo}</h3>
                <p className="mt-1.5 text-texto-sec">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Conheça o Norte ---------------- */}
      <section aria-labelledby="titulo-norte" className="rota-tracejada">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:py-20 lg:grid-cols-2">
          <div data-revelar>
            <p className="sobretitulo">Conheça o Norte</p>
            <h2 id="titulo-norte" className="mt-2 text-[clamp(1.9rem,4vw,2.75rem)] leading-tight">
              Um guia de bolso que não pede seus dados.
            </h2>
            <p className="mt-3 text-lg text-texto-sec">
              O Norte conversa por botões, explica cada tipo de unidade, tira dúvidas comuns sobre o SUS com fonte oficial e chama o SAMU 192 quando é
              urgente. Tudo roda no seu navegador: nada do que você digita sai daqui.
            </p>
            <span className="mt-5 inline-flex rounded-pilula bg-aviso-fundo px-3 py-1 text-sm font-bold text-aviso-texto">Chega em breve</span>
          </div>
          {/* Prévia ilustrativa da conversa (não é interativa ainda). */}
          <figure data-revelar style={{ ['--atraso' as string]: '0.1s' }} className="mx-auto w-full max-w-sm">
            <div className="impresso rounded-cartao p-4">
              <div className="flex items-center gap-3 border-b border-dashed border-borda pb-3">
                <Norte estado="parado" tamanho={46} decorativo />
                <div>
                  <p className="font-titulo text-lg">Norte</p>
                  <p className="text-xs text-texto-sec">Guia da Bússola SUS</p>
                </div>
              </div>
              <div className="space-y-2.5 py-4 text-[15px]">
                <p className="max-w-[85%] rounded-2xl rounded-tl-md bg-superficie-2 px-3.5 py-2.5">Oi! Eu sou o Norte. Como posso te ajudar hoje?</p>
                <p className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md bg-texto px-3.5 py-2.5 text-fundo">Preciso tomar vacina</p>
                <p className="max-w-[85%] rounded-2xl rounded-tl-md bg-superficie-2 px-3.5 py-2.5">
                  Vacina é na <strong>UBS</strong>, o posto do bairro. Quer ver as mais perto de você?
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {['Sim, mostrar', 'O que é UBS?', 'É urgente'].map((b) => (
                    <span key={b} className="rounded-pilula border-[1.5px] border-texto px-3 py-1.5 text-sm font-semibold">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
              <p className="rounded-campo bg-aviso-fundo px-3 py-2 text-xs text-aviso-texto">Não digite nome, CPF ou dados pessoais.</p>
            </div>
            <figcaption className="mt-3 text-center text-sm text-texto-sec">Prévia ilustrativa da conversa com o Norte.</figcaption>
          </figure>
        </div>
      </section>

      {/* ---------------- Urgência ---------------- */}
      <div className="mx-auto max-w-7xl px-4 pb-16">
        <div data-revelar>
          <FaixaUrgencia />
        </div>
      </div>
    </>
  );
}
