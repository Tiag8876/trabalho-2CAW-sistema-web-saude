// Mapa de verdade (Leaflet + OpenStreetMap) com as unidades de saúde do estado:
// zoom e arraste, pontos agrupados quando estão muito próximos (markercluster), pin com a FORMA de cada tipo,
// e a ficha completa da unidade (endereço, CEP, telefone, horário, serviços, "como chegar") ao clicar.
// Para teclado e leitor de tela: os pins recebem foco (Tab + Enter) e há a lista das unidades visíveis na área.
// Carregado sob demanda (lazy): o Leaflet só é baixado quando o mapa aparece.
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import { CATEGORIAS, ORDEM_CATEGORIAS, type Categoria } from '../dominio/categorias';
import { rotaApi } from '../dominio/teste';
import { prefereMenosMovimento } from '../ganchos/useMenosMovimento';
import { formatarData } from '../util/datas';
import { IconeCategoria } from './IconeCategoria';
import { Carregando } from './Carregando';
import { Norte } from './Norte';

type Ponto = [string, string, number, number, Categoria, number];
type RespostaMapa = { modo: 'online' | 'offline'; fonte: { nome: string; atualizado_em: string }; dados: Ponto[] };
type Ficha = {
  cnes: string;
  nome: string;
  categoria: Categoria;
  tipo: string;
  municipio: string;
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  cep: string | null;
  telefone: string | null;
  turno: string | null;
  lat: number | null;
  lon: number | null;
  atende_sus: boolean;
  st_ambulatorial: boolean;
  st_hospitalar: boolean;
  st_centro_cirurgico: boolean;
  st_centro_obstetrico: boolean;
  st_neonatal: boolean;
};

/** Para onde o mapa deve ir (ex.: município escolhido na busca). */
export type Alvo = { lat: number; lon: number; zoom?: number; rotulo?: string } | null;

const LIMITES_RJ: L.LatLngBoundsExpression = [
  [-23.37, -44.89],
  [-20.76, -40.96],
];
const formato = new Intl.NumberFormat('pt-BR');

// Mesmos desenhos de IconeCategoria, em texto, para o ícone HTML do Leaflet.
const FORMAS: Record<string, string> = {
  circulo: '<circle cx="12" cy="12" r="8.5"/>',
  losango: '<path d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/>',
  quadrado: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/>',
  hexagono: '<path d="M12 2.5 20.5 7.3v9.4L12 21.5 3.5 16.7V7.3Z"/>',
  gota: '<path d="M12 2.2c4.4 5.3 7.2 9 7.2 12.4a7.2 7.2 0 0 1-14.4 0C4.8 11.2 7.6 7.5 12 2.2Z"/>',
  triangulo: '<path d="M12 2.8 21.4 20.2H2.6Z"/>',
};
function iconePin(cat: Categoria, destaque = false): L.DivIcon {
  const c = CATEGORIAS[cat];
  const t = destaque ? 34 : 24;
  return L.divIcon({
    className: `pin-unidade${destaque ? ' pin-unidade--destaque' : ''}`,
    html: `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="${c.cor}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round">${FORMAS[c.forma]}</svg>`,
    iconSize: [t, t],
    iconAnchor: [t / 2, t / 2],
  });
}

// Texto do CNES é todo em maiúsculas: deixa legível ("RUA DAS FLORES" -> "Rua das Flores").
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'na', 'no']);
function legivel(t: string | null): string {
  if (!t) return '';
  return t
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}
function formatarCep(cep: string | null): string | null {
  const d = (cep ?? '').replace(/\D/g, '');
  return d.length === 8 && d !== '00000000' ? `${d.slice(0, 5)}-${d.slice(5)}` : null;
}
// Os textos do CNES vêm sem acento e em maiúsculas: aqui viram frases claras (todos os valores existentes no RJ).
const TURNOS: [RegExp, string][] = [
  [/24 HORAS/, 'Aberto 24 horas, inclusive sábados, domingos e feriados'],
  [/MANHA, TARDE E NOITE/, 'Manhã, tarde e noite'],
  [/MANHA E A TARDE/, 'Manhã e tarde'],
  [/SOMENTE PELA MANHA/, 'Só de manhã'],
  [/SOMENTE A TARDE/, 'Só à tarde'],
  [/INTERMITENTES/, 'Em turnos alternados (confirme o horário com a unidade)'],
];
function turnoLegivel(t: string | null): string | null {
  if (!t) return null;
  return TURNOS.find(([r]) => r.test(t))?.[1] ?? legivel(t);
}
const TIPOS: Record<string, string> = {
  'CENTRO DE SAUDE/UNIDADE BASICA': 'Centro de saúde / unidade básica',
  'POSTO DE SAUDE': 'Posto de saúde',
  'UNIDADE MISTA': 'Unidade mista',
  'PRONTO ATENDIMENTO': 'Pronto atendimento',
  'PRONTO SOCORRO GERAL': 'Pronto-socorro geral',
  'PRONTO SOCORRO ESPECIALIZADO': 'Pronto-socorro especializado',
  'HOSPITAL GERAL': 'Hospital geral',
  'HOSPITAL ESPECIALIZADO': 'Hospital especializado',
  'CENTRO DE ATENCAO PSICOSSOCIAL': 'Centro de Atenção Psicossocial',
  POLICLINICA: 'Policlínica',
};

// Camada dos pins agrupados. O plugin markercluster precisa do "L" global, por isso é importado aqui dentro.
function CamadaPins({
  pontos,
  aoEscolher,
  aoMover,
}: {
  pontos: Ponto[];
  aoEscolher: (cnes: string) => void;
  aoMover: (limites: L.LatLngBounds) => void;
}) {
  const mapa = useMap();
  const grupo = useRef<L.MarkerClusterGroup | null>(null);

  useEffect(() => {
    let cancelado = false;
    (window as unknown as { L: typeof L }).L = L;
    import('leaflet.markercluster').then(() => {
      if (cancelado) return;
      const g = L.markerClusterGroup({
        chunkedLoading: true,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 64,
        animate: !prefereMenosMovimento(),
        iconCreateFunction: (c) => {
          const n = c.getChildCount();
          // Mínimo de 40 px: alvo de toque confortável no celular.
          const t2 = n < 10 ? 40 : n < 100 ? 44 : 50;
          return L.divIcon({ className: 'grupo-unidades', html: `<span>${formato.format(n)}</span>`, iconSize: [t2, t2] });
        },
      });
      grupo.current = g;
      mapa.addLayer(g);
      setTimeout(() => desenhar(), 0);
    });
    return () => {
      cancelado = true;
      if (grupo.current) mapa.removeLayer(grupo.current);
      grupo.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa]);

  const desenhar = () => {
    const g = grupo.current;
    if (!g) return;
    g.clearLayers();
    g.addLayers(
      pontos.map(([cnes, nome, lat, lon, cat]) => {
        const m = L.marker([lat, lon], { icon: iconePin(cat), title: `${nome} (${CATEGORIAS[cat].nomeCurto})`, keyboard: true, alt: nome });
        m.on('click', () => aoEscolher(cnes));
        return m;
      }),
    );
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(desenhar, [pontos]);

  useEffect(() => {
    const mover = () => aoMover(mapa.getBounds());
    mapa.on('moveend', mover);
    mover();
    return () => {
      mapa.off('moveend', mover);
    };
  }, [mapa, aoMover]);
  return null;
}

// Move o mapa até o alvo (município escolhido na busca) ou até a unidade escolhida.
function Voar({ alvo }: { alvo: Alvo }) {
  const mapa = useMap();
  useEffect(() => {
    if (!alvo) return;
    const opcoes = { animate: !prefereMenosMovimento(), duration: 0.8 };
    mapa.flyTo([alvo.lat, alvo.lon], alvo.zoom ?? 12, opcoes);
  }, [alvo, mapa]);
  return null;
}

// Pin em destaque da unidade aberta (maior, com anel âmbar).
function PinDestaque({ ficha }: { ficha: Ficha | null }) {
  const mapa = useMap();
  useEffect(() => {
    if (!ficha?.lat || !ficha.lon) return;
    const m = L.marker([ficha.lat, ficha.lon], { icon: iconePin(ficha.categoria, true), interactive: false, zIndexOffset: 1000 }).addTo(mapa);
    return () => {
      m.remove();
    };
  }, [ficha, mapa]);
  return null;
}

function Selo({ children }: { children: React.ReactNode }) {
  return <li className="rounded-pilula border border-borda bg-superficie-2 px-2.5 py-0.5 text-xs font-semibold">{children}</li>;
}

function FichaUnidade({ ficha, carregando, aoFechar }: { ficha: Ficha | null; carregando: boolean; aoFechar: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ficha) titulo.current?.focus();
  }, [ficha]);
  if (carregando && !ficha) return <Carregando texto="Abrindo a ficha da unidade..." />;
  if (!ficha) return null;
  const c = CATEGORIAS[ficha.categoria];
  const endereco = [legivel(ficha.logradouro), ficha.numero && ficha.numero !== 'S/N' ? ficha.numero : ficha.numero ? 's/nº' : ''].filter(Boolean).join(', ');
  const cep = formatarCep(ficha.cep);
  const turno = turnoLegivel(ficha.turno);
  const rota = ficha.lat && ficha.lon ? `https://www.google.com/maps/dir/?api=1&destination=${ficha.lat},${ficha.lon}` : null;
  const servicos = [
    ficha.atende_sus && 'Atende pelo SUS',
    ficha.st_ambulatorial && 'Consultas (ambulatório)',
    ficha.st_hospitalar && 'Internação',
    ficha.st_centro_cirurgico && 'Centro cirúrgico',
    ficha.st_centro_obstetrico && 'Centro obstétrico (parto)',
    ficha.st_neonatal && 'UTI/cuidado neonatal',
  ].filter(Boolean) as string[];
  return (
    <article aria-labelledby="ficha-titulo" className="aparecer">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-texto-sec">
          <IconeCategoria categoria={ficha.categoria} tamanho={18} />
          {c.nome}
        </p>
        <button
          type="button"
          onClick={aoFechar}
          className="-mr-1 -mt-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-pilula text-xl text-texto-sec hover:bg-superficie-2"
          aria-label="Fechar a ficha da unidade"
        >
          ×
        </button>
      </div>
      <h3 id="ficha-titulo" ref={titulo} tabIndex={-1} className="mt-1 font-titulo text-2xl leading-tight outline-none">
        {ficha.nome}
      </h3>
      <p className="mt-1 text-sm text-texto-sec">Tipo no CNES: {TIPOS[ficha.tipo] ?? legivel(ficha.tipo)}</p>
      <dl className="mt-4 space-y-2.5 border-t border-dashed border-borda pt-4 text-[15px]">
        <div>
          <dt className="text-xs font-bold uppercase tracking-[0.12em] text-texto-sec">Endereço</dt>
          <dd>
            {endereco || 'Endereço não informado ao CNES'}
            {ficha.bairro ? ` · ${legivel(ficha.bairro)}` : ''}
            <br />
            {ficha.municipio} – RJ{cep ? ` · CEP ${cep}` : ''}
          </dd>
        </div>
        {turno && (
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-texto-sec">Funcionamento</dt>
            <dd>{turno}</dd>
          </div>
        )}
        {ficha.telefone && (
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-texto-sec">Telefone</dt>
            <dd>
              <a href={`tel:${ficha.telefone.replace(/[^\d+]/g, '')}`} className="font-semibold">
                {ficha.telefone}
              </a>
            </dd>
          </div>
        )}
      </dl>
      {servicos.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Serviços registrados no CNES">
          {servicos.map((s) => (
            <Selo key={s}>{s}</Selo>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {rota && (
          <a
            href={rota}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-campo bg-texto px-4 font-bold text-fundo no-underline transition-[scale] duration-150 active:scale-[0.97]"
          >
            Como chegar <span aria-hidden="true">↗</span>
            <span className="sr-only">(abre o Google Maps em outra aba)</span>
          </a>
        )}
        {ficha.lat && ficha.lon && (
          <a
            href={`geo:${ficha.lat},${ficha.lon}?q=${ficha.lat},${ficha.lon}(${encodeURIComponent(ficha.nome)})`}
            className="inline-flex min-h-11 items-center rounded-campo border-[1.5px] border-texto px-4 font-semibold text-texto no-underline"
          >
            Abrir no app de mapas
          </a>
        )}
      </div>
      <p className="mt-4 text-xs text-texto-sec">
        CNES {ficha.cnes}. Confirme o horário antes de ir: os dados são os informados pela própria unidade ao Ministério da Saúde.
      </p>
    </article>
  );
}

type Props = { alvo: Alvo };

export default function MapaUnidades({ alvo }: Props) {
  const [resp, setResp] = useState<RespostaMapa | null>(null);
  const [erro, setErro] = useState(false);
  const [filtro, setFiltro] = useState<Record<Categoria, boolean>>({ ubs: true, upa: true, hospital: true, caps: true, maternidade: true, policlinica: true });
  const [limites, setLimites] = useState<L.LatLngBounds | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [carregandoFicha, setCarregandoFicha] = useState(false);
  const [alvoMapa, setAlvoMapa] = useState<Alvo>(null);

  useEffect(() => {
    const controle = new AbortController();
    fetch(rotaApi('/api/unidades/mapa'), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setResp)
      .catch((e) => e.name !== 'AbortError' && setErro(true));
    return () => controle.abort();
  }, []);

  useEffect(() => setAlvoMapa(alvo), [alvo]);

  // Abre a ficha: busca na API só quando a pessoa clica (o mapa carrega leve).
  useEffect(() => {
    if (!escolhida) return setFicha(null);
    const controle = new AbortController();
    setCarregandoFicha(true);
    fetch(rotaApi(`/api/unidades/${encodeURIComponent(escolhida)}`), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => setFicha(d.dados))
      .catch(() => setFicha(null))
      .finally(() => setCarregandoFicha(false));
    return () => controle.abort();
  }, [escolhida]);

  const visiveisPorFiltro = useMemo(() => (resp ? resp.dados.filter((p) => filtro[p[4]]) : []), [resp, filtro]);
  const contagem = useMemo(() => {
    const c: Partial<Record<Categoria, number>> = {};
    for (const p of resp?.dados ?? []) c[p[4]] = (c[p[4]] ?? 0) + 1;
    return c;
  }, [resp]);
  // Unidades dentro da área visível do mapa (para a lista alternativa).
  const naArea = useMemo(
    () => (limites ? visiveisPorFiltro.filter((p) => limites.contains([p[2], p[3]])) : []),
    [limites, visiveisPorFiltro],
  );

  // Escolher pela lista também leva o mapa até a unidade (pelo mapa ela já está à vista).
  const escolher = (cnes: string, voar = false) => {
    setEscolhida(cnes);
    const p = voar ? resp?.dados.find((d) => d[0] === cnes) : null;
    if (p) setAlvoMapa({ lat: p[2], lon: p[3], zoom: 16 });
  };
  const aoMover = useMemo(() => (b: L.LatLngBounds) => setLimites(b), []);

  if (erro) {
    return (
      <div className="impresso flex flex-col items-center gap-3 rounded-campo px-4 py-12 text-center" role="alert">
        <Norte estado="preocupado" tamanho={100} decorativo />
        <p className="text-lg font-semibold">Não conseguimos carregar o mapa agora.</p>
        <p className="text-texto-sec">A busca continua funcionando. Tente recarregar em instantes.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="impresso relative rounded-campo p-2 sm:p-3">
        <span className="fita -top-3 left-10 z-[500]" aria-hidden="true" />
        {/* Filtros: tocar liga e desliga cada tipo no mapa. */}
        {/* No celular os filtros correm numa linha só (rolagem lateral); na tela larga, quebram em linhas. */}
        <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-dashed border-borda px-1 pb-2 sm:flex-wrap sm:overflow-visible" role="group" aria-label="Tipos de unidade no mapa">
          {ORDEM_CATEGORIAS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={filtro[c]}
              onClick={() => setFiltro((f) => ({ ...f, [c]: !f[c] }))}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pilula px-2.5 text-sm font-semibold transition-[scale,opacity] duration-150 active:scale-[0.96] ${
                filtro[c] ? 'text-texto' : 'text-texto-sec line-through opacity-60'
              }`}
            >
              <IconeCategoria categoria={c} tamanho={16} />
              {CATEGORIAS[c].nomeCurto}
              <span className="tabular-nums text-texto-sec">{formato.format(contagem[c] ?? 0)}</span>
            </button>
          ))}
        </div>

        <div className="relative mt-2 overflow-hidden rounded-[6px] border border-borda">
          {!resp && (
            <div className="absolute inset-0 z-[600] grid place-items-center bg-fundo/80">
              <Carregando texto="Carregando as unidades no mapa..." />
            </div>
          )}
          <MapContainer
            // Abre enquadrando o estado inteiro (limites aproximados do RJ).
            bounds={LIMITES_RJ}
            boundsOptions={{ padding: [8, 8] }}
            minZoom={7}
            maxZoom={18}
            scrollWheelZoom={false}
            zoomAnimation={!prefereMenosMovimento()}
            className="mapa-papel h-[440px] w-full sm:h-[520px]"
            attributionControl
            aria-label="Mapa das unidades de saúde do estado do Rio de Janeiro. Use os botões de zoom ou a lista abaixo do mapa."
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              maxZoom={19}
              detectRetina
            />
            {resp && <CamadaPins pontos={visiveisPorFiltro} aoEscolher={(c) => escolher(c)} aoMover={aoMover} />}
            <Voar alvo={alvoMapa} />
            <PinDestaque ficha={ficha} />
          </MapContainer>

          {/* Ficha da unidade: painel sobre o mapa (no celular, ocupa a parte de baixo). */}
          {(ficha || carregandoFicha) && (
            <div className="absolute inset-x-2 bottom-2 z-[700] max-h-[75%] overflow-auto rounded-cartao border-[1.5px] border-texto bg-superficie p-4 shadow-[4px_4px_0_var(--c-texto)] sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-3 sm:max-h-none sm:w-[340px]">
              <FichaUnidade ficha={ficha} carregando={carregandoFicha} aoFechar={() => setEscolhida(null)} />
            </div>
          )}
        </div>
        <p className="mt-2 px-1 text-xs text-texto-sec">
          {resp ? `${formato.format(visiveisPorFiltro.length)} unidades no mapa · ` : ''}Toque num ponto para ver a ficha · use + e − ou dois dedos para
          aproximar.{' '}
          {resp && (
            <>
              Fonte: {resp.fonte.nome}, atualizado em {formatarData(resp.fonte.atualizado_em)}
              {resp.modo === 'offline' ? ' (modo offline)' : ''}.
            </>
          )}
        </p>
      </div>

      {/* Alternativa ao mapa: as unidades da área que está aparecendo. */}
      <details className="mt-3 min-w-0 overflow-hidden rounded-campo border border-borda bg-superficie p-3">
        <summary className="cursor-pointer text-sm font-semibold">
          Lista das unidades desta área do mapa ({formato.format(naArea.length)})
        </summary>
        {naArea.length > 0 ? (
          <ul className="mt-2 max-h-72 divide-y divide-borda overflow-auto" aria-label="Unidades na área visível do mapa">
            {naArea.slice(0, 80).map(([cnes, nome, , , cat]) => (
              <li key={cnes}>
                <button type="button" onClick={() => escolher(cnes, true)} className="flex min-h-11 w-full items-center gap-2 px-1 py-1.5 text-left hover:bg-superficie-2">
                  <IconeCategoria categoria={cat} tamanho={16} />
                  <span className="flex-1">{nome}</span>
                  <span className="text-xs text-texto-sec">{CATEGORIAS[cat].nomeCurto}</span>
                </button>
              </li>
            ))}
            {naArea.length > 80 && <li className="px-1 py-2 text-sm text-texto-sec">Aproxime o mapa para ver as outras {formato.format(naArea.length - 80)}.</li>}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-texto-sec">Nenhuma unidade nesta área com os filtros escolhidos.</p>
        )}
      </details>
    </div>
  );
}
