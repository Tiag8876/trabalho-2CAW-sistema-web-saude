// Mapa de verdade (Leaflet + OpenStreetMap) com as unidades de saúde do estado:
// zoom e arraste, pontos agrupados quando estão muito próximos (markercluster), pin com a FORMA de cada tipo,
// e a ficha completa da unidade (endereço, CEP, telefone, horário, serviços, "como chegar") ao clicar.
// Também: tela cheia, "usar minha localização" (fica só no navegador), CEP e município (o mapa enquadra o
// município inteiro e desenha o contorno do IBGE) e a lista das unidades mais próximas, com distância.
// Para teclado e leitor de tela: os pins recebem foco (Tab + Enter) e há a lista das unidades visíveis na área.
// Carregado sob demanda (lazy): o Leaflet só é baixado quando o mapa aparece.
import { nomeBusca } from '../../shared/texto';
import { mesmoBairro } from '../util/bairro';
import { precisaoFraca, textoPrecisao } from '../util/localizacao';
import { porPrioridade } from '../util/prioridade';
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { MapContainer, ZoomControl, useMap } from 'react-leaflet';
import { ligarZoomSuave } from './mapa/zoomSuave';
import { useTemaAtual } from '../ganchos/useTemaAtual';
import { CATEGORIAS, ORDEM_CATEGORIAS, type Categoria } from '../dominio/categorias';
import { rotaApi } from '../dominio/teste';
import { prefereMenosMovimento } from '../ganchos/useMenosMovimento';
import { useLocalizacao } from '../ganchos/useLocalizacao';
import { useTelaLarga } from '../ganchos/useTelaLarga';
import { useTelaBaixa } from '../ganchos/useTelaBaixa';
import { CLASSE_FOLHA, FolhaConvite } from './FolhaConvite';
import { distanciaKm, formatarDistancia } from '../util/distancia';
import { linkComoChegar } from '../util/rota';
import { formatarData } from '../util/datas';
import { IconeCategoria } from './IconeCategoria';
import { EscolhaTipo } from './EscolhaTipo';
import { Link } from 'wouter';
import { Logo } from './Logo';
import { Carregando } from './Carregando';
import { Norte } from './Norte';

type Ponto = [string, string, number, number, Categoria, number, 0 | 1, string?, (0 | 1 | 2)?];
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
  localizacao_origem?: 'cnes' | 'endereco' | 'estabelecimento' | 'overture' | 'cnefe';
  rua_mapa?: string | null;
  cep_mapa?: string | null;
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
  | { tipo: 'ponto'; lat: number; lon: number; rotulo: string; origem: 'gps' | 'cep' | 'bairro'; aproximado?: boolean; /** nome do município (só para bairro) */ municipio?: string; /** erro da localização do aparelho, em metros */ precisaoM?: number; /** a pessoa arrastou o pin até o lugar certo */ marcado?: boolean; /** id do município (só para bairro) */ municipioId?: number }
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
/** Título curto da lista: "Taquara e arredores", "Perto de você", "Perto de 24358-080". */
/** A categoria "UBS" junta clínica da família, centro de saúde e posto: o nome cadastrado diz qual é. */
function tipoDeUbs(nome: string): string {
  const n = ` ${nomeBusca(nome)} `;
  if (/ (cf|clinica da familia|esf|usf|ubsf|psf|saude da familia|estrategia) /.test(n)) return 'Clínica da família';
  if (/ (cms|centro municipal de saude|centro de saude|csm) /.test(n)) return 'Centro de saúde';
  if (/ (posto|subposto) /.test(n)) return 'Posto de saúde';
  return 'UBS';
}

/** Rótulo do tipo na lista: separa hospital geral de especializado e os tipos de UBS. */
function nomeDoTipo(p: { cat: Categoria; nome: string; nivel?: number }): string {
  if (p.cat === 'hospital') return p.nivel === 2 ? 'Hospital especializado' : p.nivel === 0 ? 'Hospital geral 24 h' : 'Hospital geral';
  if (p.cat === 'ubs') return tipoDeUbs(p.nome);
  return CATEGORIAS[p.cat].nomeCurto;
}

function tituloLista(o: { origem: string; rotulo: string }): string {
  return o.origem === 'bairro' ? `${o.rotulo} e arredores` : o.origem === 'gps' ? 'Perto de você' : `Perto de ${o.rotulo}`;
}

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
  [/24 HORAS/, 'Aberto 24 horas, todos os dias'],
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
function Voar({ destino, margem }: { destino: Destino; margem: Margem }) {
  const mapa = useMap();
  useEffect(() => {
    if (!destino) return;
    // Desloca o centro para a unidade aparecer na parte livre do mapa (entre a busca e a folha de baixo).
    const ponto = mapa.project([destino.lat, destino.lon], destino.zoom).add([-(margem.esq ?? 0) / 2, (margem.base - margem.topo) / 2]);
    mapa.flyTo(mapa.unproject(ponto, destino.zoom), destino.zoom, { animate: !prefereMenosMovimento(), duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destino, mapa]);
  return null;
}

// Município escolhido: busca o contorno oficial (IBGE), desenha a borda tracejada e enquadra o município inteiro.
/** Faixas do mapa cobertas por painéis (busca no topo, folha embaixo, painel à esquerda no computador). */
type Margem = { topo: number; base: number; esq?: number };
const SEM_MARGEM: Margem = { topo: 24, base: 24 };

function ContornoMunicipio({ id, margem = SEM_MARGEM }: { id: number | null; margem?: Margem }) {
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
        mapa.flyToBounds(camada.getBounds(), { paddingTopLeft: [16 + (margem.esq ?? 0), margem.topo], paddingBottomRight: [16, margem.base], animate: !prefereMenosMovimento(), duration: 0.8 });
      })
      .catch(() => {});
    return () => {
      controle.abort();
      camada?.remove();
    };
  }, [id, mapa]);
  return null;
}

// Bairro escolhido: desenha o contorno do bairro (OpenStreetMap) e enquadra o bairro inteiro, como no município.
// Se não houver contorno, avisa (aoFalhar) e o mapa enquadra as unidades do bairro.
function ContornoBairro({ bairro, margem = SEM_MARGEM, aoFalhar, aoAchar }: { bairro: Origem | null; margem?: Margem; aoFalhar: () => void; /** centro do contorno: a lista passa a contar a distância a partir dele */ aoAchar: (lat: number, lon: number) => void }) {
  const mapa = useMap();
  const chave = bairro ? `${bairro.rotulo}|${bairro.municipio}` : '';
  useEffect(() => {
    if (!bairro) return;
    const controle = new AbortController();
    let camada: L.GeoJSON | null = null;
    const q = new URLSearchParams({ nome: bairro.rotulo, municipio: bairro.municipio ?? '', lat: String(bairro.lat), lon: String(bairro.lon) });
    fetch(`/api/bairros/contorno?${q}`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        if (!d.dados) return aoFalhar();
        camada = L.geoJSON(d.dados.geometria, {
          interactive: false,
          style: { color: '#14283A', weight: 2.5, dashArray: '6 6', fillColor: '#E8A33D', fillOpacity: 0.12 },
        }).addTo(mapa);
        const centro = camada.getBounds().getCenter();
        aoAchar(centro.lat, centro.lng);
        mapa.flyToBounds(camada.getBounds(), { paddingTopLeft: [24 + (margem.esq ?? 0), margem.topo + 8], paddingBottomRight: [24, margem.base + 8], animate: !prefereMenosMovimento(), duration: 0.8 });
      })
      .catch((e) => e.name !== 'AbortError' && aoFalhar());
    return () => {
      controle.abort();
      camada?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, mapa]);
  return null;
}

// Ponto de partida (localização ou CEP): marcador "você está aqui" e enquadramento com as unidades mais próximas.
function MarcadorOrigem({ origem, perto, margem = SEM_MARGEM, aoArrastar }: { origem: Origem | null; perto: { lat: number; lon: number }[]; margem?: Margem; aoArrastar?: (lat: number, lon: number) => void }) {
  const mapa = useMap();
  useEffect(() => {
    if (!origem) return;
    const gps = origem.origem === 'gps';
    // Localização do aparelho: o ponto pode ser arrastado até o lugar certo (no computador a estimativa erra por km).
    const ponto = L.marker([origem.lat, origem.lon], {
      draggable: gps,
      keyboard: false,
      zIndexOffset: 1000, // fica por cima dos pins das unidades (senão não dá para pegar e arrastar)
      icon: L.divIcon({ className: 'pin-origem', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      title: gps ? 'Você está aqui. Arraste para ajustar.' : origem.rotulo,
    }).bindTooltip(gps ? (origem.marcado ? 'Ponto que você marcou' : 'Você está aqui') : origem.rotulo, { permanent: true, direction: 'top', offset: [0, -12], className: 'rotulo-origem' });
    if (gps && aoArrastar) ponto.on('dragend', () => { const c = ponto.getLatLng(); aoArrastar(c.lat, c.lng); });
    const camadas: L.Layer[] = [ponto];
    // Círculo de precisão: a área onde a pessoa provavelmente está (só quando o erro é grande o bastante para ver).
    if (gps && !origem.marcado && origem.precisaoM && origem.precisaoM > 30)
      camadas.unshift(L.circle([origem.lat, origem.lon], { radius: origem.precisaoM, color: '#1F5F99', weight: 1, dashArray: '4 4', fillColor: '#1F5F99', fillOpacity: 0.08, interactive: false }));
    const grupo = L.layerGroup(camadas).addTo(mapa);
    return () => {
      grupo.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origem, mapa]);
  // Enquadra a origem e as 5 unidades mais próximas (só quando a origem muda; depois de arrastar o pin, o mapa fica parado).
  const chave = origem && !origem.marcado ? `${origem.lat},${origem.lon}` : '';
  useEffect(() => {
    if (!origem) return;
    const pts: L.LatLngTuple[] = [[origem.lat, origem.lon], ...perto.slice(0, 5).map((p) => [p.lat, p.lon] as L.LatLngTuple)];
    const limites = L.latLngBounds(pts);
    // Localização fraca: mostra o círculo inteiro, para a pessoa ver a área e arrastar o pin até a casa dela.
    if (origem.origem === 'gps' && origem.precisaoM && origem.precisaoM > 300) limites.extend(L.latLng(origem.lat, origem.lon).toBounds(origem.precisaoM * 2));
    mapa.flyToBounds(limites, { paddingTopLeft: [40 + (margem.esq ?? 0), margem.topo + 16], paddingBottomRight: [40, margem.base + 16], maxZoom: 16, animate: !prefereMenosMovimento(), duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, mapa]);
  return null;
}

// Quando o mapa muda de tamanho (tela cheia), o Leaflet precisa recalcular a área visível.
// Mapa-base: OpenFreeMap (desenhado com dados do OpenStreetMap), estilo claro só com ruas, nomes, água e parques,
// sem ícones de comércio, para os pins das unidades aparecerem. É vetorial: o zoom é contínuo, sem "piscar".
// Se o aparelho não tiver WebGL, cai para os blocos comuns do OpenStreetMap.
const CREDITO_BASE = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openfreemap.org">OpenFreeMap</a>';
function CamadaBase({ escuro }: { escuro: boolean }) {
  const mapa = useMap();
  useEffect(() => {
    let camada: L.Layer | null = null;
    let cancelado = false;
    // O desenhador do mapa-base é pesado: chega depois, à parte. Os pins e a busca já funcionam enquanto isso.
    Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')])
      .then(() => import('@maplibre/maplibre-gl-leaflet'))
      .then(() => {
        if (cancelado) return;
        camada = (L as unknown as { maplibreGL: (o: object) => L.Layer }).maplibreGL({
          style: `https://tiles.openfreemap.org/styles/${escuro ? 'fiord' : 'positron'}`,
          attribution: CREDITO_BASE,
        });
        camada.addTo(mapa);
      })
      .catch(() => {
        if (cancelado) return;
        camada = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(mapa);
      });
    return () => {
      cancelado = true;
      camada?.remove();
    };
  }, [mapa, escuro]);
  return null;
}

// Liga o zoom contínuo da rodinha/trackpad (quem pediu menos movimento fica com o zoom direto do Leaflet).
function ZoomSuave() {
  const mapa = useMap();
  useEffect(() => (prefereMenosMovimento() ? undefined : ligarZoomSuave(mapa)), [mapa]);
  return null;
}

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
    const m = L.marker([ficha.lat, ficha.lon], { icon: iconePin(ficha.categoria, true), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(mapa);
    return () => {
      m.remove();
    };
  }, [ficha, mapa]);
  return null;
}

function FichaUnidade({ ficha, carregando, aoFechar, distancia }: { ficha: Ficha | null; carregando: boolean; aoFechar: () => void; distancia: string | null }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ficha) titulo.current?.focus();
  }, [ficha]);
  if (carregando && !ficha) return <Carregando texto="Abrindo a ficha da unidade..." />;
  if (!ficha) return null;
  const c = CATEGORIAS[ficha.categoria];
  const enderecoCnes = [legivel(ficha.logradouro), ficha.numero && ficha.numero !== 'S/N' ? ficha.numero : ficha.numero ? 's/nº' : ''].filter(Boolean).join(', ');
  // Pin conferido (CNEFE do IBGE ou Overture): mostra o endereço que acompanha esse ponto; o do CNES fica numa linha pequena.
  const endereco = ficha.rua_mapa || enderecoCnes;
  const cep = formatarCep((ficha.rua_mapa ? ficha.cep_mapa : ficha.cep) ?? null);
  const cnesDifere = !!ficha.rua_mapa && nomeBusca(ficha.rua_mapa.replace(/\b(r|av|estr|pq|pca|rua|avenida|estrada|parque|praca)\b\.?/gi, '')) !== nomeBusca(`${ficha.logradouro ?? ''} ${ficha.numero ?? ''}`.replace(/\b(rua|r|av|avenida|estrada|est|parque|praca)\b/gi, ''));
  const turno = turnoLegivel(ficha.turno);
  const rota = linkComoChegar(ficha);
  const servicos = [
    ficha.natureza_publica ? 'Unidade pública' : 'Conveniada ao SUS',
    ficha.st_ambulatorial && 'Consultas',
    ficha.st_hospitalar && 'Internação',
    ficha.st_centro_cirurgico && 'Centro cirúrgico',
    ficha.st_centro_obstetrico && 'Parto',
    ficha.st_neonatal && 'Neonatal',
  ].filter(Boolean) as string[];
  // Ficha compacta: tudo cabe no cartão sem rolar (celular e computador). Cada informação numa linha curta.
  const Linha = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
    <div className="grid grid-cols-[4.6rem_1fr] gap-2">
      <dt className="pt-px text-[10.5px] font-bold uppercase tracking-[0.08em] text-texto-sec">{rotulo}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
  return (
    <article aria-labelledby="ficha-titulo" className="aparecer">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-texto-sec">
          <IconeCategoria categoria={ficha.categoria} tamanho={15} />
          <span className="truncate">{TIPOS[ficha.tipo] ?? c.nome}</span>
        </p>
        <button
          type="button"
          onClick={aoFechar}
          className="-my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pilula text-lg text-texto-sec hover:bg-superficie-2"
          aria-label="Fechar a ficha da unidade"
        >
          ×
        </button>
      </div>
      <h3 id="ficha-titulo" ref={titulo} tabIndex={-1} className="font-titulo text-[17px] leading-snug outline-none">
        {ficha.nome}
      </h3>
      {distancia && <p className="text-xs font-semibold text-azul-texto">{distancia}</p>}
      <dl className="mt-2 space-y-1 border-t border-dashed border-borda pt-2 text-[13px] leading-snug">
        <Linha rotulo="Endereço">
          {endereco || 'Não informado ao CNES'}
          {ficha.bairro ? `, ${legivel(ficha.bairro)}` : ''} · {ficha.municipio}
          {cep ? ` · CEP ${cep}` : ''}
          {cnesDifere && (
            <span className="block text-[11px] text-texto-sec">
              No cadastro do CNES: {enderecoCnes || 'não informado'}
              {formatarCep(ficha.cep) ? ` · CEP ${formatarCep(ficha.cep)}` : ''}
            </span>
          )}
        </Linha>
        {turno && <Linha rotulo="Horário">{turno}</Linha>}
        {ficha.telefone && (
          <Linha rotulo="Telefone">
            <a href={`tel:${ficha.telefone.replace(/[^\d+]/g, '')}`} className="font-semibold">
              {ficha.telefone}
            </a>
          </Linha>
        )}
        {servicos.length > 0 && <Linha rotulo="Serviços">{servicos.join(' · ')}</Linha>}
      </dl>
      <div className="mt-2.5 flex items-center gap-3">
        {rota && (
          <a
            href={rota}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-campo bg-texto px-3.5 text-sm font-bold text-fundo no-underline transition-[scale] duration-150 active:scale-[0.97]"
          >
            Como chegar <span aria-hidden="true">↗</span>
            <span className="sr-only">(abre o Google Maps em outra aba)</span>
          </a>
        )}
        <p className="text-[11px] leading-tight text-texto-sec">
          CNES {ficha.cnes}. {ficha.localizacao_origem === 'endereco' ? 'Pin posicionado pelo endereço (aproximado).' : ficha.localizacao_origem === 'estabelecimento' ? 'Pin conferido no OpenStreetMap.' : ficha.localizacao_origem === 'overture' ? 'Pin conferido na Overture Maps.' : ficha.localizacao_origem === 'cnefe' ? 'Pin no endereço do CNEFE (IBGE, Censo 2022).' : 'Posição como está no cadastro do Ministério (não conferida).'}
        </p>
      </div>
    </article>
  );
}

type Props = {
  alvo: Alvo;
  /** 'cartao' = mapa num cartão (computador); 'app' = mapa em tela inteira com tudo sobreposto (celular). */
  /** 'app': celular (busca no topo, folha embaixo). 'painel': computador (mapa na seção inteira, painel à esquerda). */
  modo?: 'cartao' | 'app' | 'painel';
  /** Título e texto curto no alto do painel (modo painel). */
  cabecalho?: React.ReactNode;
  /** Campo de busca que flutua no topo do mapa (modo app). */
  topo?: React.ReactNode;
  /** Aviso vindo da busca (ex.: CEP não encontrado), mostrado na folha de baixo (modo app). */
  aviso?: string | null;
};

export default function MapaUnidades({ alvo, modo = 'cartao', topo, aviso, cabecalho }: Props) {
  const temaEscuro = useTemaAtual() === 'escuro';
  const [verTodasPerto, setVerTodasPerto] = useState(false);
  // Puxar a folha (celular): quanto o dedo andou na vertical; negativo = para cima. null = sem arrasto.
  const [arrasto, setArrasto] = useState<number | null>(null);
  const inicioArrasto = useRef<number | null>(null);
  const arrastou = useRef(false);
  const listaRef = useRef<HTMLOListElement>(null);
  const [resp, setResp] = useState<RespostaMapa | null>(null);
  const [erro, setErro] = useState(false);
  // Filtro de escolha direta: null = todas; tocar num tipo mostra só ele (tocar de novo volta para todas).
  const [tipo, setTipo] = useState<Categoria | null>(null);
  // Depois de escolher o lugar, a folha pergunta o que a pessoa procura; a lista só aparece depois da escolha.
  const [escolheuTipo, setEscolheuTipo] = useState(false);
  const [limites, setLimites] = useState<L.LatLngBounds | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [carregandoFicha, setCarregandoFicha] = useState(false);
  const [destino, setDestino] = useState<Destino>(null);
  const [origem, setOrigem] = useState<Origem | null>(null);
  const [municipioId, setMunicipioId] = useState<number | null>(null);
  const [cheia, setCheia] = useState(false);
  // Bairro sem contorno no OpenStreetMap: o mapa enquadra as unidades do bairro e mostra o ponto.
  const [bairroSemContorno, setBairroSemContorno] = useState(false);
  const local = useLocalizacao();
  // Na tela larga a lista "Mais perto" vira um painel sobre o mapa.
  const sobreMapa = useTelaLarga();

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
      setBairroSemContorno(false);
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
    // Bairro: primeiro todas as unidades cadastradas nesse bairro (no CNES), depois as de perto. Nos outros casos, as 8 mais perto.
    const chave = origem.origem === 'bairro' ? nomeBusca(origem.rotulo) : '';
    const todas = visiveisPorFiltro
      .map(([cnes, nome, lat, lon, cat, mun, sus, bairro, nivel]) => ({ cnes, nome, lat, lon, cat, nivel: nivel ?? 1, especializado: nivel === 2, sus: sus === 1, km: distanciaKm(origem.lat, origem.lon, lat, lon), doBairro: chave !== '' && mesmoBairro(bairro ?? '', chave) && (origem.municipioId == null || mun === origem.municipioId) }))
      .sort((a, b) => Number(b.doBairro) - Number(a.doBairro) || a.km - b.km);
    const doBairro = todas.filter((p) => p.doBairro).length;
    // Escolhe pela distância (as do bairro e as mais perto) e mostra pela prioridade: UPA, clínica da família, hospital...
    // Um tipo escolhido: todas dele até 20 km (pega os bairros vizinhos), no mínimo 8 e no máximo 25.
    // "Ver tudo": as do bairro e as mais perto, um pouco mais folgado.
    const escolhidas = tipo
      ? todas.filter((p, i) => p.doBairro || i < 8 || (p.km <= 20 && i < 25))
      : todas.slice(0, Math.max(12, doBairro + 5));
    // Regra do usuário: a UPA e o hospital geral 24 h mais perto sempre entram na lista, mesmo longe (se o filtro não os esconde).
    // Em "Ver tudo" entram as 2 UPAs e os 3 hospitais gerais 24 h mais perto (os grandes hospitais da região, mesmo em bairros vizinhos).
    for (const [cat, quantos, vale] of [['upa', 2, () => true], ['hospital', 3, (p: { nivel: number }) => p.nivel === 0]] as const)
      for (const p of todas.filter((x) => x.cat === cat && vale(x)).sort((a, b) => a.km - b.km).slice(0, tipo ? 1 : quantos))
        if (!escolhidas.some((e) => e.cnes === p.cnes)) escolhidas.push({ ...p, doBairro: false });
    return escolhidas.sort(porPrioridade);
  }, [origem, visiveisPorFiltro, tipo]);
  // Distância até a mais perto de cada tipo (para as opções de "O que você procura?").
  const maisPertoPorTipo = useMemo(() => {
    const d: Partial<Record<Categoria, number>> = {};
    // Hospital: conta o geral 24 h mais perto que atende pelo SUS (o especializado não serve como "hospital mais perto").
    if (origem) for (const [, , lat, lon, cat, , , , nivel] of base) if (!(cat === 'hospital' && nivel !== 0)) d[cat] = Math.min(d[cat] ?? Infinity, distanciaKm(origem.lat, origem.lon, lat, lon));
    return d;
  }, [origem, base]);
  // Lugar novo: volta a perguntar (o contorno do bairro só ajusta o centro, não conta como lugar novo).
  const lugar = origem ? `${origem.origem}|${origem.rotulo}` : '';
  useEffect(() => setEscolheuTipo(false), [lugar]);
  const hospitalMaisPerto = perto.filter((p) => p.cat === 'hospital' && p.nivel === 0).sort((a, b) => a.km - b.km)[0]?.cnes;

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
      setOrigem({ tipo: 'ponto', lat: p.lat, lon: p.lon, rotulo: 'Você está aqui', origem: 'gps', precisaoM: p.precisaoM });
    }
  };

  const distanciaFicha = ficha && origem && ficha.lat != null && ficha.lon != null
    ? `${formatarDistancia(distanciaKm(origem.lat, origem.lon, ficha.lat, ficha.lon))} ${origem.origem === 'gps' ? 'de você' : origem.origem === 'cep' ? 'do CEP' : `do centro de ${origem.rotulo}`} (em linha reta)`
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
              {tituloLista(origem)}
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
                      <span className="text-xs text-texto-sec">{nomeDoTipo(p)}{p.cnes === hospitalMaisPerto ? ' · o mais perto' : origem.origem === 'bairro' && (p.doBairro ? ' · no bairro' : ' · perto')}</span>
                    </span>
                    <span className="shrink-0 font-titulo text-base tabular-nums">{formatarDistancia(p.km)}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="px-1 text-xs text-texto-sec">Distância em linha reta. O caminho de verdade aparece em "Como chegar".</p>
          </section>
        );

  const emPainel = modo === 'painel';
  const emApp = modo === 'app' || emPainel;
  const telaBaixa = useTelaBaixa();
  // No celular, a busca cobre o topo do mapa e a folha cobre a base: o enquadramento desconta essas faixas.
  const margem: Margem = emPainel ? { topo: 24, base: 24, esq: 400 } : emApp ? { topo: 100, base: 130 } : SEM_MARGEM;
  const renderMapa = (classe: string) => (
          <MapContainer
            // Abre enquadrando o estado inteiro (limites aproximados do RJ).
            bounds={LIMITES_RJ}
            boundsOptions={emApp ? { paddingTopLeft: [4 + (margem.esq ?? 0), margem.topo], paddingBottomRight: [4, margem.base] } : { padding: [8, 8] }}
            minZoom={6}
            zoomSnap={0} // zoom contínuo (sem degraus): pinça, rodinha e enquadramentos param em qualquer ponto
            zoomDelta={0.5} // botões + e − andam meio nível
            zoomControl={false}
            maxZoom={18}
            scrollWheelZoom // com o mouse sobre o mapa, a rodinha aproxima e afasta (não rola a página); ver ZoomSuave
            zoomAnimation={!prefereMenosMovimento()}
            className={classe}
            attributionControl={!emApp || emPainel}
            aria-label="Mapa das unidades de saúde do estado do Rio de Janeiro. Use os botões de zoom ou a lista abaixo do mapa."
          >
            <CamadaBase escuro={temaEscuro} />
            <ZoomControl position="bottomright" />
            <ZoomSuave />
            {resp && <CamadaPins pontos={visiveisPorFiltro} aoEscolher={(c) => escolher(c)} aoMover={aoMover} />}
            <Voar destino={destino} margem={ficha || carregandoFicha ? { ...margem, base: emApp && !emPainel ? 300 : margem.base } : margem} />
            <ContornoMunicipio id={municipioId} margem={margem} />
            {/* Bairro com contorno: o destaque é o contorno; o ponto e o enquadramento pelas unidades ficam para os outros casos. */}
            <ContornoBairro bairro={origem?.origem === 'bairro' && !bairroSemContorno ? origem : null} margem={margem} aoFalhar={() => setBairroSemContorno(true)} aoAchar={(lat, lon) => setOrigem((o) => (o?.origem === 'bairro' ? { ...o, lat, lon } : o))} />
            <MarcadorOrigem origem={origem?.origem === 'bairro' && !bairroSemContorno ? null : origem} perto={perto} margem={margem} aoArrastar={(lat, lon) => setOrigem((o) => (o?.origem === 'gps' ? { ...o, lat, lon, marcado: true, precisaoM: undefined } : o))} />
            <PinDestaque ficha={ficha} />
            <AjustarTamanho cheia={cheia} />
          </MapContainer>
  );

  // ---------- Celular: o mapa é a tela (busca e filtros no topo, folha de baixo com o conteúdo) ----------
  if (emApp) {
    // Pílula de 34 px de altura; o ::before invisível estende a área de toque para 44 px.
    const chip = "relative inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-pilula border-[1.5px] px-2.5 text-[13px] font-semibold shadow-[1px_2px_0_rgb(20_40_58/0.2)] before:absolute before:-inset-y-[5px] before:inset-x-0 before:content-[''] baixa:h-[30px] baixa:gap-1 baixa:px-2 baixa:text-[12.5px] baixa:before:-inset-y-[7px]";
    const curta = emPainel ? 6 : telaBaixa ? 2 : 3;
    // Mesmo com a lista fechada, o hospital mais perto aparece (regra do usuário).
    const primeiras = [...perto.slice(0, curta), ...perto.slice(curta).filter((p) => p.cnes === hospitalMaisPerto)];
    const pertoVisiveis = verTodasPerto ? perto : primeiras;
    // No celular a lista inteira fica montada, na mesma ordem, e a folha só "abre" (altura): assim dá para puxar como uma etiqueta.
    const ordemLista = [...primeiras, ...perto.filter((p) => !primeiras.includes(p))];
    const LINHA = 45; // altura de uma linha da lista (44 px de toque + a borda tracejada)
    const fechadaPx = primeiras.length * LINHA;
    const abertaPx = Math.max(fechadaPx, Math.min(ordemLista.length * LINHA, Math.round((typeof window !== 'undefined' ? window.innerHeight : 700) * 0.5)));
    const podePuxar = !emPainel && !ficha && !carregandoFicha && !!origem && escolheuTipo && ordemLista.length > primeiras.length;
    const alturaLista = arrasto != null ? Math.min(abertaPx, Math.max(fechadaPx, (verTodasPerto ? abertaPx : fechadaPx) - arrasto)) : verTodasPerto ? abertaPx : fechadaPx;
    const puxar = {
      onPointerDown: (e: React.PointerEvent) => {
        // Com a lista aberta e rolada, arrastar dentro dela rola a lista (não fecha a folha).
        if (verTodasPerto && listaRef.current && listaRef.current.scrollTop > 0 && listaRef.current.contains(e.target as Node)) return;
        inicioArrasto.current = e.clientY;
        arrastou.current = false;
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (inicioArrasto.current == null) return;
        const dy = e.clientY - inicioArrasto.current;
        if (Math.abs(dy) > 6) {
          arrastou.current = true;
          setArrasto(dy);
        }
      },
      onPointerUp: () => {
        if (arrasto != null) setVerTodasPerto(arrasto < -30 ? true : arrasto > 30 ? false : verTodasPerto);
        setArrasto(null);
        inicioArrasto.current = null;
      },
      onPointerCancel: () => {
        setArrasto(null);
        inicioArrasto.current = null;
      },
      // Depois de um arrasto, o "toque" que o navegador dispara não abre a unidade que estava sob o dedo.
      onClickCapture: (e: React.MouseEvent) => {
        if (arrastou.current) {
          e.preventDefault();
          e.stopPropagation();
          arrastou.current = false;
        }
      },
    };
    const quantosNoBairro = perto.filter((p) => p.doBairro).length;
    const noMunicipio = alvo?.tipo === 'municipio' && municipioId != null ? visiveisPorFiltro.filter((p) => p[5] === municipioId).length : null;
    const filtros = (
      <div className={emPainel ? 'flex flex-wrap gap-1.5' : 'pointer-events-auto -mx-2 flex gap-1.5 overflow-x-auto px-2 py-1.5'} role="group" aria-label="Tipos de unidade no mapa">
            <button type="button" aria-pressed={tipo === null} onClick={() => { setTipo(null); setEscolheuTipo(true); }} className={`${chip} ${tipo === null ? 'border-texto bg-texto text-fundo' : 'border-texto bg-superficie text-texto'}`}>
              Todas
            </button>
            {ORDEM_CATEGORIAS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={tipo === c}
                onClick={() => { setTipo((t) => (t === c ? null : c)); setEscolheuTipo(true); }}
                className={`${chip} ${tipo === c ? 'border-texto bg-texto text-fundo' : 'border-texto bg-superficie text-texto'}`}
              >
                <IconeCategoria categoria={c} tamanho={15} />
                {CATEGORIAS[c].nomeCurto}
              </button>
            ))}
      </div>
    );
    // Localização fraca (comum no computador): avisa e diz como acertar, antes da pergunta ou da lista.
    const avisoPrecisao = origem?.origem === 'gps' && precisaoFraca(origem.precisaoM) && !ficha && !carregandoFicha && (
      <p role="status" className="mb-1.5 rounded-campo bg-aviso-fundo px-2.5 py-1.5 text-[12.5px] leading-snug text-aviso-texto">
        <strong>Sua localização veio aproximada ({textoPrecisao(origem.precisaoM!)}).</strong> No computador isso é comum. Para acertar, arraste o pin azul até sua casa ou digite seu CEP na busca.
      </p>
    );
    const conteudo = (
      <>
          {avisoPrecisao}
          {ficha || carregandoFicha ? (
            <FichaUnidade ficha={ficha} carregando={carregandoFicha} aoFechar={() => setEscolhida(null)} distancia={distanciaFicha} />
          ) : origem && !escolheuTipo ? (
            <EscolhaTipo
              titulo={tituloLista(origem)}
              maisPerto={maisPertoPorTipo}
              aoEscolher={(c) => { setTipo(c); setEscolheuTipo(true); setVerTodasPerto(false); }}
              aoLimpar={() => { setOrigem(null); setVerTodasPerto(false); }}
            />
          ) : origem && perto.length > 0 ? (
            <section aria-labelledby="titulo-perto">
              <div className="flex touch-none items-center justify-between gap-2">
                <h3 id="titulo-perto" className="min-w-0 truncate font-titulo text-base baixa:text-[15px]">
                  {tituloLista(origem)}
                </h3>
                {/* Tela baixa: "ver todas" sobe para o título (sem linha extra embaixo). */}
                {telaBaixa && (verTodasPerto || perto.length > pertoVisiveis.length) && (
                  <button type="button" onClick={() => setVerTodasPerto((v) => !v)} className="-my-1 ml-auto min-h-11 shrink-0 px-1 text-[13px] font-bold text-azul-texto">
                    {verTodasPerto ? 'Menos' : `Ver todas (${perto.length})`}
                  </button>
                )}
                <button type="button" onClick={() => { setOrigem(null); setVerTodasPerto(false); }} className="-my-1 -mr-2 grid min-h-11 min-w-11 place-items-center text-lg text-texto-sec" aria-label="Limpar a busca por proximidade">
                  ×
                </button>
              </div>
              {origem.aproximado && <p className="text-xs text-texto-sec">Posição aproximada: centro do município.</p>}
              {/* Subtítulo em itálico coral (estilo .sobretitulo): diz a regra da ordem sem alongar o título. */}
              <p className="flex items-center gap-1 text-xs italic text-coral baixa:text-[11px]">
                <span className="min-w-0 truncate">
                  {origem.origem === 'bairro' ? (quantosNoBairro > 0 ? `${quantosNoBairro} no bairro · ` : 'Nenhuma no bairro · ') : ''}
                  {tipo ? CATEGORIAS[tipo].nomeCurto : 'UPA e clínica da família primeiro'}
                </span>
                <button type="button" onClick={() => setEscolheuTipo(false)} className="-my-3 shrink-0 px-1 py-3 font-bold not-italic text-azul-texto underline">
                  trocar
                </button>
              </p>
              <ol
                ref={listaRef}
                className={emPainel ? (verTodasPerto ? 'max-h-[42vh] overflow-auto' : '') : `${verTodasPerto ? 'overflow-auto' : 'overflow-hidden'} ${arrasto == null ? 'transition-[max-height] duration-300 ease-out motion-reduce:transition-none' : ''}`}
                style={emPainel ? undefined : { maxHeight: alturaLista, touchAction: verTodasPerto ? 'pan-y' : 'none' }}
              >
                {(emPainel ? pertoVisiveis : ordemLista).map((p) => (
                  <li key={p.cnes}>
                    <button type="button" onClick={() => escolher(p.cnes, true)} className="flex min-h-11 w-full items-center gap-2 border-t border-dashed border-borda py-1 text-left">
                      <IconeCategoria categoria={p.cat} tamanho={18} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.nome}</span>
                        <span className="block text-xs text-texto-sec">
                          {nomeDoTipo(p)}
                          {p.cnes === hospitalMaisPerto ? ' · o mais perto' : origem.origem === 'bairro' && (p.doBairro ? ' · no bairro' : ' · perto')}
                        </span>
                      </span>
                      <span className="shrink-0 font-titulo tabular-nums">{formatarDistancia(p.km)}</span>
                    </button>
                  </li>
                ))}
              </ol>
              {(verTodasPerto || perto.length > pertoVisiveis.length) && !telaBaixa && (
                <button type="button" onClick={() => setVerTodasPerto((v) => !v)} className="min-h-11 w-full text-sm font-bold text-azul-texto">
                  {verTodasPerto ? 'Ver menos' : `Ver mais ${perto.length - pertoVisiveis.length}`}
                </button>
              )}
            </section>
          ) : (
            <FolhaConvite
              titulo={noMunicipio != null && alvo?.tipo === 'municipio' ? `${alvo.nome}: ${formato.format(noMunicipio)} unidades do SUS` : undefined}
              texto={noMunicipio != null ? 'Aproxime e toque numa unidade para ver a ficha.' : undefined}
              // No computador não há "perto de mim": sem GPS, o navegador estima pela rede e erra por quilômetros (pedido do usuário).
              aoLocalizar={sobreMapa ? undefined : usarLocalizacao}
              localizando={local.estado === 'pedindo'}
            />
          )}
          {(aviso || local.erro) && (
            <p role="alert" className="mt-1.5 rounded-campo bg-aviso-fundo px-2.5 py-1.5 text-[13px] text-aviso-texto">
              {aviso ?? local.erro}
            </p>
          )}
          {/* Linha da fonte (some com a ficha aberta, que já ocupa a folha). */}
          <p className={`mt-1 min-h-[13px] truncate text-[10px] leading-tight text-texto-sec ${ficha || carregandoFicha ? 'hidden' : ''}`}>
            {resp && `Fonte: ${resp.fonte.nome}, atualizado em ${formatarData(resp.fonte.atualizado_em)}${resp.modo === 'offline' ? ' (modo offline)' : ''}. `}
            ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
              OpenStreetMap
            </a>{' '}
            · OpenFreeMap
          </p>
      </>
    );
    const carregando = !resp && (
      <div className="absolute inset-0 z-[600] grid place-items-center bg-fundo/80">
        <Carregando texto="Carregando as unidades no mapa..." />
      </div>
    );

    // ---------- Computador: o mapa ocupa a seção inteira e um painel à esquerda concentra busca, filtros e resultado ----------
    if (emPainel) {
      return (
        <div className="relative isolate h-full w-full overflow-hidden bg-superficie-2">
          {carregando}
          {renderMapa('mapa-papel mapa-painel h-full w-full')}
          <aside aria-label="Busca e resultado" className="impresso absolute bottom-3 left-3 top-3 z-[650] flex w-[376px] flex-col gap-2.5 overflow-y-auto rounded-cartao p-3.5">
            {cabecalho}
            <div>{topo}</div>
            {filtros}
            <div className="rota-tracejada" />
            <div className="min-h-0">{conteudo}</div>
          </aside>
        </div>
      );
    }

    return (
      <div className="relative isolate h-full w-full overflow-hidden bg-superficie-2">
        {carregando}
        {renderMapa('mapa-papel mapa-app h-full w-full')}

        {/* Topo: busca, localização e filtros flutuando sobre o mapa. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[650] space-y-1.5 p-2 baixa:space-y-1">
          <div className="pointer-events-auto flex items-start gap-2 baixa:gap-1.5">
            {/* Tela baixa: o cabeçalho some e o logo fica aqui, levando para "Sobre os dados" (onde também está o modo escuro). */}
            <Link href="/sobre" aria-label="Bússola SUS: sobre os dados e modo escuro" className="impresso hidden h-[46px] w-[46px] shrink-0 place-items-center rounded-cartao no-underline baixa:grid">
              <Logo tamanho={28} />
            </Link>
            <div className="min-w-0 flex-1">{topo}</div>
            <button
              type="button"
              onClick={usarLocalizacao}
              disabled={local.estado === 'pedindo'}
              aria-label={local.estado === 'pedindo' ? 'Localizando...' : 'Usar minha localização'}
              className="impresso grid h-[46px] w-[46px] shrink-0 place-items-center rounded-cartao text-texto active:scale-[0.96]"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </button>
          </div>
          {filtros}
        </div>

        {/* Folha de baixo: convite, as mais próximas ou a ficha da unidade. */}
        <div className={CLASSE_FOLHA} {...(podePuxar ? puxar : {})} style={podePuxar ? { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' } : undefined} onDragStart={podePuxar ? (e) => e.preventDefault() : undefined}>
          {/* Alça: puxar para cima abre a lista inteira; para baixo, fecha. O botão "Ver todas" faz o mesmo para quem não arrasta. */}
          <span className={`mx-auto mb-1.5 block h-1 w-10 rounded-pilula ${podePuxar ? 'bg-texto-sec' : 'bg-borda'}`} aria-hidden="true" />
           {conteudo}
        </div>
      </div>
    );
  }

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
          <div className="absolute right-2 top-2 z-[650] flex flex-col items-end gap-2 sm:flex-row-reverse">
            <button type="button" onClick={() => setCheia((c) => !c)} className={botaoMapa} aria-pressed={cheia}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                {cheia ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
              </svg>
              {/* No celular, só o ícone (o nome fica para o leitor de tela). */}
              <span className="sr-only sm:not-sr-only">{cheia ? 'Sair da tela cheia' : 'Tela cheia'}</span>
            </button>
            {!sobreMapa && (
            <button type="button" onClick={usarLocalizacao} className={botaoMapa} disabled={local.estado === 'pedindo'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              <span className="sr-only sm:not-sr-only">{local.estado === 'pedindo' ? 'Localizando...' : 'Minha localização'}</span>
            </button>
            )}
          </div>
          {renderMapa(`mapa-papel w-full ${cheia ? 'h-full' : 'h-[420px] sm:h-[520px] lg:h-full'}`)}

          {sobreMapa && listaPerto}
          {/* Ficha da unidade: painel sobre o mapa (no celular, ocupa a parte de baixo). */}
          {(ficha || carregandoFicha) && (
            <div className="absolute inset-x-2 bottom-2 z-[700] rounded-cartao border-[1.5px] border-texto bg-superficie p-3 shadow-[3px_3px_0_var(--c-texto)] sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-[60px] sm:w-[320px]">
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
