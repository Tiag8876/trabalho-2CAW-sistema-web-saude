// Mapa de verdade (Leaflet + OpenStreetMap) com as unidades de saúde do estado:
// zoom e arraste, pontos agrupados quando estão muito próximos (markercluster), pin com a FORMA de cada tipo,
// e a ficha completa da unidade (endereço, CEP, telefone, horário, serviços, "como chegar") ao clicar.
// Também: tela cheia, "usar minha localização" (fica só no navegador), CEP e município (o mapa enquadra o
// município inteiro e desenha o contorno do IBGE) e a lista das unidades mais próximas, com distância.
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
import { useLocalizacao } from '../ganchos/useLocalizacao';
import { distanciaKm, formatarDistancia } from '../util/distancia';
import { formatarData } from '../util/datas';
import { IconeCategoria } from './IconeCategoria';
import { Carregando } from './Carregando';
import { Norte } from './Norte';

type Ponto = [string, string, number, number, Categoria, number, 0 | 1];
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
  natureza_publica: boolean;
  st_ambulatorial: boolean;
  st_hospitalar: boolean;
  st_centro_cirurgico: boolean;
  st_centro_obstetrico: boolean;
  st_neonatal: boolean;
};

/** O que a busca pediu ao mapa: enquadrar um município ou partir de um ponto (localização ou CEP). */
export type Alvo =
  | { tipo: 'municipio'; id: number; nome: string }
  | { tipo: 'ponto'; lat: number; lon: number; rotulo: string; origem: 'gps' | 'cep'; aproximado?: boolean }
  | null;
type Origem = Extract<Alvo, { tipo: 'ponto' }>;
/** Para onde o mapa voa (unidade escolhida na lista). */
type Destino = { lat: number; lon: number; zoom: number } | null;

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
function Voar({ destino }: { destino: Destino }) {
  const mapa = useMap();
  useEffect(() => {
    if (!destino) return;
    mapa.flyTo([destino.lat, destino.lon], destino.zoom, { animate: !prefereMenosMovimento(), duration: 0.8 });
  }, [destino, mapa]);
  return null;
}

// Município escolhido: busca o contorno oficial (IBGE), desenha a borda tracejada e enquadra o município inteiro.
function ContornoMunicipio({ id }: { id: number | null }) {
  const mapa = useMap();
  useEffect(() => {
    if (id == null) return;
    const controle = new AbortController();
    let camada: L.GeoJSON | null = null;
    fetch(`/api/municipios/${id}/contorno`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        camada = L.geoJSON(d.dados.geometria, {
          interactive: false,
          style: { color: '#14283A', weight: 2.5, dashArray: '6 6', fillColor: '#E8A33D', fillOpacity: 0.07 },
        }).addTo(mapa);
        mapa.flyToBounds(camada.getBounds(), { padding: [24, 24], animate: !prefereMenosMovimento(), duration: 0.8 });
      })
      .catch(() => {});
    return () => {
      controle.abort();
      camada?.remove();
    };
  }, [id, mapa]);
  return null;
}

// Ponto de partida (localização ou CEP): marcador "você está aqui" e enquadramento com as unidades mais próximas.
function MarcadorOrigem({ origem, perto }: { origem: Origem | null; perto: { lat: number; lon: number }[] }) {
  const mapa = useMap();
  useEffect(() => {
    if (!origem) return;
    const grupo = L.layerGroup([
      L.circleMarker([origem.lat, origem.lon], { radius: 16, color: '#1F5F99', weight: 1, fillColor: '#1F5F99', fillOpacity: 0.15, interactive: false }),
      L.circleMarker([origem.lat, origem.lon], { radius: 8, color: '#FFFFFF', weight: 3, fillColor: '#1F5F99', fillOpacity: 1 }).bindTooltip(
        origem.origem === 'gps' ? 'Você está aqui' : origem.rotulo,
        { permanent: true, direction: 'top', offset: [0, -10], className: 'rotulo-origem' },
      ),
    ]).addTo(mapa);
    return () => {
      grupo.remove();
    };
  }, [origem, mapa]);
  // Enquadra a origem e as 5 unidades mais próximas (só quando a origem muda).
  const chave = origem ? `${origem.lat},${origem.lon}` : '';
  useEffect(() => {
    if (!origem) return;
    const pts: L.LatLngTuple[] = [[origem.lat, origem.lon], ...perto.slice(0, 5).map((p) => [p.lat, p.lon] as L.LatLngTuple)];
    mapa.flyToBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16, animate: !prefereMenosMovimento(), duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, mapa]);
  return null;
}

// Quando o mapa muda de tamanho (tela cheia), o Leaflet precisa recalcular a área visível.
function AjustarTamanho({ cheia }: { cheia: boolean }) {
  const mapa = useMap();
  useEffect(() => {
    const t = window.setTimeout(() => mapa.invalidateSize(), 60);
    // Também quando a caixa do mapa muda de tamanho (janela redimensionada, lista aberta...).
    const obs = new ResizeObserver(() => mapa.invalidateSize());
    obs.observe(mapa.getContainer());
    return () => {
      window.clearTimeout(t);
      obs.disconnect();
    };
  }, [cheia, mapa]);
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

function FichaUnidade({ ficha, carregando, aoFechar, distancia }: { ficha: Ficha | null; carregando: boolean; aoFechar: () => void; distancia: string | null }) {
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
    ficha.natureza_publica ? 'Unidade pública' : 'Conveniada: atende pelo SUS',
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
      <h3 id="ficha-titulo" ref={titulo} tabIndex={-1} className="mt-0.5 font-titulo text-xl leading-tight outline-none sm:mt-1 sm:text-2xl">
        {ficha.nome}
      </h3>
      {distancia && <p className="mt-1 text-sm font-semibold text-azul-texto">{distancia}</p>}
      <p className="mt-1 hidden text-sm text-texto-sec sm:block">Tipo no CNES: {TIPOS[ficha.tipo] ?? legivel(ficha.tipo)}</p>
      <dl className="mt-2.5 space-y-1.5 border-t border-dashed border-borda pt-2.5 text-sm sm:mt-4 sm:space-y-2.5 sm:pt-4 sm:text-[15px]">
        <div>
          <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-texto-sec sm:text-xs">Endereço</dt>
          <dd>
            {endereco || 'Endereço não informado ao CNES'}
            {ficha.bairro ? ` · ${legivel(ficha.bairro)}` : ''}
            <br />
            {ficha.municipio} – RJ{cep ? ` · CEP ${cep}` : ''}
          </dd>
        </div>
        {turno && (
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-texto-sec sm:text-xs">Funcionamento</dt>
            <dd>{turno}</dd>
          </div>
        )}
        {ficha.telefone && (
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-texto-sec sm:text-xs">Telefone</dt>
            <dd>
              <a href={`tel:${ficha.telefone.replace(/[^\d+]/g, '')}`} className="font-semibold">
                {ficha.telefone}
              </a>
            </dd>
          </div>
        )}
      </dl>
      {servicos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5 sm:mt-4" aria-label="Serviços registrados no CNES">
          {servicos.map((s) => (
            <Selo key={s}>{s}</Selo>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2 sm:mt-5">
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
      <p className="mt-3 text-xs text-texto-sec sm:mt-4">
        CNES {ficha.cnes}. Confirme o horário antes de ir: os dados são os informados pela própria unidade ao Ministério da Saúde.
      </p>
    </article>
  );
}

type Props = { alvo: Alvo };

export default function MapaUnidades({ alvo }: Props) {
  const [resp, setResp] = useState<RespostaMapa | null>(null);
  const [erro, setErro] = useState(false);
  // Filtro de escolha direta: null = todas; tocar num tipo mostra só ele (tocar de novo volta para todas).
  const [tipo, setTipo] = useState<Categoria | null>(null);
  const [limites, setLimites] = useState<L.LatLngBounds | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [carregandoFicha, setCarregandoFicha] = useState(false);
  const [destino, setDestino] = useState<Destino>(null);
  const [origem, setOrigem] = useState<Origem | null>(null);
  const [municipioId, setMunicipioId] = useState<number | null>(null);
  const [cheia, setCheia] = useState(false);
  const local = useLocalizacao();
  // Tela larga? (decide onde a lista "Mais perto" aparece)
  const [largo, setLargo] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const mudou = () => setLargo(mq.matches);
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);
  const sobreMapa = largo;

  useEffect(() => {
    const controle = new AbortController();
    fetch(rotaApi('/api/unidades/mapa'), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setResp)
      .catch((e) => e.name !== 'AbortError' && setErro(true));
    return () => controle.abort();
  }, []);

  // O que veio da busca: município (enquadra o contorno) ou ponto (origem para as mais próximas).
  useEffect(() => {
    if (!alvo) return;
    setEscolhida(null);
    if (alvo.tipo === 'municipio') {
      setOrigem(null);
      setMunicipioId(alvo.id);
    } else {
      setMunicipioId(null);
      setOrigem(alvo);
    }
  }, [alvo]);

  // Tela cheia: trava a rolagem da página e fecha com Esc.
  useEffect(() => {
    if (!cheia) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setCheia(false);
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener('keydown', tecla);
    };
  }, [cheia]);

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

  // A base já só tem a rede do SUS (a carga descarta privados sem atendimento SUS).
  const base = useMemo(() => resp?.dados ?? [], [resp]);
  const visiveisPorFiltro = useMemo(() => (tipo ? base.filter((p) => p[4] === tipo) : base), [base, tipo]);
  const contagem = useMemo(() => {
    const c: Partial<Record<Categoria, number>> = {};
    for (const p of base) c[p[4]] = (c[p[4]] ?? 0) + 1;
    return c;
  }, [base]);
  // Unidades dentro da área visível do mapa (para a lista alternativa).
  const naArea = useMemo(
    () => (limites ? visiveisPorFiltro.filter((p) => limites.contains([p[2], p[3]])) : []),
    [limites, visiveisPorFiltro],
  );
  // As mais próximas da origem (calculado aqui no navegador), respeitando os filtros.
  const perto = useMemo(() => {
    if (!origem) return [];
    return visiveisPorFiltro
      .map(([cnes, nome, lat, lon, cat]) => ({ cnes, nome, lat, lon, cat, km: distanciaKm(origem.lat, origem.lon, lat, lon) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 8);
  }, [origem, visiveisPorFiltro]);

  // Escolher pela lista também leva o mapa até a unidade (pelo mapa ela já está à vista).
  const escolher = (cnes: string, voar = false) => {
    setEscolhida(cnes);
    const p = voar ? resp?.dados.find((d) => d[0] === cnes) : null;
    if (p) setDestino({ lat: p[2], lon: p[3], zoom: 16 });
  };
  const aoMover = useMemo(() => (b: L.LatLngBounds) => setLimites(b), []);

  const usarLocalizacao = async () => {
    const p = await local.pedir();
    if (p) {
      setMunicipioId(null);
      setEscolhida(null);
      setOrigem({ tipo: 'ponto', lat: p.lat, lon: p.lon, rotulo: 'Você está aqui', origem: 'gps' });
    }
  };

  const distanciaFicha = ficha && origem && ficha.lat != null && ficha.lon != null
    ? `${formatarDistancia(distanciaKm(origem.lat, origem.lon, ficha.lat, ficha.lon))} ${origem.origem === 'gps' ? 'de você' : 'do CEP'} (em linha reta)`
    : null;

  if (erro) {
    return (
      <div className="impresso flex flex-col items-center gap-3 rounded-campo px-4 py-12 text-center" role="alert">
        <Norte estado="preocupado" tamanho={100} decorativo />
        <p className="text-lg font-semibold">Não conseguimos carregar o mapa agora.</p>
        <p className="text-texto-sec">A busca continua funcionando. Tente recarregar em instantes.</p>
      </div>
    );
  }

  // No computador, a lista "Mais perto" vira um painel sobre o mapa (o mapa não encolhe); no celular fica abaixo.
  const listaPerto = origem && perto.length > 0 && (
          <section aria-labelledby="titulo-perto" className={
            sobreMapa
              ? 'absolute bottom-7 left-2 top-[92px] z-[640] w-[280px] overflow-auto rounded-cartao border-[1.5px] border-texto bg-superficie p-2 shadow-[3px_3px_0_var(--c-texto)]'
              : `mt-2 min-w-0 ${cheia ? 'max-h-[30vh] overflow-auto' : ''}`
          }>
            <h3 id="titulo-perto" className="px-1 font-titulo text-lg">
              Mais perto {origem.origem === 'gps' ? 'de você' : `de ${origem.rotulo}`}
              {origem.aproximado && <span className="ml-2 font-texto text-xs text-texto-sec">(posição aproximada: centro do município)</span>}
            </h3>
            {/* minmax(0,1fr) e min-w-0: nomes longos são cortados com "..." em vez de alargar a página. */}
            <ol className={`mt-1 grid grid-cols-[minmax(0,1fr)] gap-1 ${sobreMapa ? '' : 'sm:grid-cols-2'}`}>
              {perto.map((p) => (
                <li key={p.cnes} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => escolher(p.cnes, true)}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-campo px-2 py-1.5 text-left hover:bg-superficie-2 ${escolhida === p.cnes ? 'bg-superficie-2' : ''}`}
                  >
                    <IconeCategoria categoria={p.cat} tamanho={18} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.nome}</span>
                      <span className="text-xs text-texto-sec">{CATEGORIAS[p.cat].nomeCurto}</span>
                    </span>
                    <span className="shrink-0 font-titulo text-base tabular-nums">{formatarDistancia(p.km)}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="px-1 text-xs text-texto-sec">Distância em linha reta. O caminho de verdade aparece em "Como chegar".</p>
          </section>
        );

  const botaoMapa =
    'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-campo border-[1.5px] border-texto bg-superficie px-2.5 text-sm font-bold text-texto shadow-[2px_2px_0_var(--c-texto)] transition-[scale] duration-150 active:scale-[0.97]';

  return (
    <div
      // "isolate" prende as camadas do mapa (o Leaflet usa z-index até 1000) dentro deste bloco:
      // sem isso o mapa passava por cima da tela de abertura e do cabeçalho.
      className={cheia ? 'fixed inset-0 z-[90] isolate flex flex-col bg-fundo p-2 sm:p-4' : 'relative isolate lg:flex lg:h-full lg:min-h-0 lg:flex-col'}
      role={cheia ? 'dialog' : undefined}
      aria-modal={cheia || undefined}
      aria-label={cheia ? 'Mapa em tela cheia' : undefined}
    >
      <div className={`impresso relative rounded-campo p-2 sm:p-3 ${cheia ? 'flex min-h-0 flex-1 flex-col' : 'lg:flex lg:min-h-0 lg:flex-1 lg:flex-col'}`}>
        {!cheia && <span className="fita -top-3 left-10 z-[500]" aria-hidden="true" />}
        {/* Filtros de escolha direta: tocar num tipo mostra só ele; "Todas" volta ao conjunto completo. No celular correm numa linha só (rolagem lateral). */}
        <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-dashed border-borda px-1 pb-2 sm:flex-wrap sm:overflow-visible" role="group" aria-label="Tipos de unidade no mapa">
          <button
            type="button"
            aria-pressed={tipo === null}
            onClick={() => setTipo(null)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pilula border-[1.5px] px-3 text-sm font-bold transition-[scale] duration-150 active:scale-[0.96] ${
              tipo === null ? 'border-texto bg-texto text-fundo' : 'border-borda text-texto'
            }`}
          >
            Todas <span className="tabular-nums opacity-80">{formato.format(base.length)}</span>
          </button>
          {ORDEM_CATEGORIAS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={tipo === c}
              onClick={() => setTipo((t) => (t === c ? null : c))}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-pilula border-[1.5px] px-2.5 text-sm font-semibold transition-[scale] duration-150 active:scale-[0.96] ${
                tipo === c ? 'border-texto bg-superficie-2 text-texto' : 'border-transparent text-texto'
              }`}
            >
              <IconeCategoria categoria={c} tamanho={16} />
              {CATEGORIAS[c].nomeCurto}
              <span className="tabular-nums text-texto-sec">{formato.format(contagem[c] ?? 0)}</span>
            </button>
          ))}
        </div>

        <div className={`relative mt-2 overflow-hidden rounded-[6px] border border-borda ${cheia ? 'min-h-0 flex-1' : 'lg:min-h-0 lg:flex-1'}`}>
          {!resp && (
            <div className="absolute inset-0 z-[600] grid place-items-center bg-fundo/80">
              <Carregando texto="Carregando as unidades no mapa..." />
            </div>
          )}
          {/* Botões do mapa: localização e tela cheia. */}
          <div className="absolute right-2 top-2 z-[650] flex flex-col items-end gap-2">
            <button type="button" onClick={() => setCheia((c) => !c)} className={botaoMapa} aria-pressed={cheia}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                {cheia ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
              </svg>
              {/* No celular, só o ícone (o nome fica para o leitor de tela). */}
              <span className="sr-only sm:not-sr-only">{cheia ? 'Sair da tela cheia' : 'Tela cheia'}</span>
            </button>
            <button type="button" onClick={usarLocalizacao} className={botaoMapa} disabled={local.estado === 'pedindo'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              <span className="sr-only sm:not-sr-only">{local.estado === 'pedindo' ? 'Localizando...' : 'Minha localização'}</span>
            </button>
          </div>
          <MapContainer
            // Abre enquadrando o estado inteiro (limites aproximados do RJ).
            bounds={LIMITES_RJ}
            boundsOptions={{ padding: [8, 8] }}
            minZoom={7}
            maxZoom={18}
            scrollWheelZoom // com o mouse sobre o mapa, a rodinha aproxima e afasta (não rola a página)
            zoomAnimation={!prefereMenosMovimento()}
            className={`mapa-papel w-full ${cheia ? 'h-full' : 'h-[420px] sm:h-[520px] lg:h-full'}`}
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
            <Voar destino={destino} />
            <ContornoMunicipio id={municipioId} />
            <MarcadorOrigem origem={origem} perto={perto} />
            <PinDestaque ficha={ficha} />
            <AjustarTamanho cheia={cheia} />
          </MapContainer>

          {sobreMapa && listaPerto}
          {/* Ficha da unidade: painel sobre o mapa (no celular, ocupa a parte de baixo). */}
          {(ficha || carregandoFicha) && (
            <div className="absolute inset-x-2 bottom-2 z-[700] max-h-[62%] overflow-auto rounded-cartao border-[1.5px] border-texto bg-superficie p-3 shadow-[3px_3px_0_var(--c-texto)] sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-[108px] sm:max-h-none sm:w-[340px] sm:p-4">
              <FichaUnidade ficha={ficha} carregando={carregandoFicha} aoFechar={() => setEscolhida(null)} distancia={distanciaFicha} />
            </div>
          )}
        </div>

        {local.erro && (
          <p role="alert" className="mt-2 rounded-campo bg-aviso-fundo px-3 py-2 text-sm text-aviso-texto">
            {local.erro}
          </p>
        )}

        {!sobreMapa && listaPerto}

        {!cheia && (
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
        )}
      </div>

      {/* Alternativa ao mapa: as unidades da área que está aparecendo. */}
      {!cheia && (
        <details className="mt-3 min-w-0 overflow-hidden rounded-campo border border-borda bg-superficie p-3 lg:mt-2 lg:shrink-0 lg:py-2">
          <summary className="cursor-pointer text-sm font-semibold">
            Lista das unidades desta área do mapa ({formato.format(naArea.length)})
          </summary>
          {naArea.length > 0 ? (
            <ul className="mt-2 max-h-72 divide-y divide-borda overflow-auto lg:max-h-40" aria-label="Unidades na área visível do mapa">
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
      )}
    </div>
  );
}
