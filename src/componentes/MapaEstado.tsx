// Mapa interativo do estado do RJ, em papel e tinta: o contorno dos 92 municípios (IBGE) em SVG e as 4 mil unidades (CNES) em canvas.
// O canvas desenha milhares de pontos sem pesar; cada tipo de unidade tem cor E forma (círculo, losango...).
// Os pontos surgem em sequência; quem pede menos movimento vê todos de uma vez.
// Alternativa sem mapa: a lista de seleção e a tabela com os mesmos números (para teclado e leitor de tela).
// Carregado sob demanda (lazy): só baixa os dados quando a pessoa chega nesta parte da página.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIAS, type Categoria } from '../dominio/categorias';
import { rotaApi } from '../dominio/teste';
import { prefereMenosMovimento } from '../ganchos/useMenosMovimento';
import { IconeCategoria } from './IconeCategoria';
import { Carregando } from './Carregando';
import { formatarData } from '../util/datas';
import { Norte } from './Norte';

type Geometria = { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
type MunicipioPanorama = {
  id: number;
  nome: string;
  populacao: number | null;
  unidades: number;
  por_categoria: Partial<Record<Categoria, number>>;
  geometria: Geometria | null;
  is_teste?: boolean;
};
type Panorama = {
  modo: 'online' | 'offline';
  fonte: { nome: string; atualizado_em: string };
  categorias: Categoria[];
  municipios: MunicipioPanorama[];
  pontos: [number, number, number][];
};

// Cores de tinta para o mapa em papel (as formas continuam as mesmas da legenda).
export const COR_NO_MAPA: Record<Categoria, string> = {
  ubs: '#2E7D5B',
  upa: '#D9643A',
  hospital: '#1F5F99',
  caps: '#7A5BA8',
  maternidade: '#B9487A',
  policlinica: '#B07A1E',
};

const LARGURA = 1000;
const formato = new Intl.NumberFormat('pt-BR');
const formato1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Projeção simples (equiretangular com correção da latitude): boa o bastante para um estado pequeno.
function criarProjecao(municipios: MunicipioPanorama[], pontos: [number, number, number][]) {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  const visitar = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [lon, lat] = c as number[];
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
    } else if (Array.isArray(c)) c.forEach(visitar);
  };
  municipios.forEach((m) => m.geometria && visitar(m.geometria.coordinates));
  // Os pontos também entram nos limites (ex.: unidades de teste no mar, com ?teste=1, não ficam fora do desenho).
  pontos.forEach((p) => visitar(p));
  // Sem nenhum contorno nem ponto não há o que desenhar (ex.: banco sem a malha do IBGE carregada).
  if (!Number.isFinite(minLon) || maxLon === minLon) return null;
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const escala = LARGURA / ((maxLon - minLon) * k);
  const altura = (maxLat - minLat) * escala;
  return {
    altura,
    xy: (lon: number, lat: number): [number, number] => [(lon - minLon) * k * escala, (maxLat - lat) * escala],
  };
}

function caminho(g: Geometria, xy: (lon: number, lat: number) => [number, number]): string {
  const poligonos = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as number[][][][];
  return poligonos
    .map((anéis) => anéis.map((anel) => anel.map(([lon, lat], i) => `${i ? 'L' : 'M'}${xy(lon, lat).map((v) => v.toFixed(1)).join(' ')}`).join('') + 'Z').join(''))
    .join('');
}

// Desenha a forma de cada categoria no canvas (as mesmas formas da legenda).
function desenharForma(ctx: CanvasRenderingContext2D, forma: string, x: number, y: number, r: number) {
  ctx.beginPath();
  if (forma === 'circulo') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (forma === 'losango') { ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r * 1.3, y); ctx.lineTo(x, y + r * 1.3); ctx.lineTo(x - r * 1.3, y); }
  else if (forma === 'quadrado') ctx.rect(x - r, y - r, r * 2, r * 2);
  else if (forma === 'hexagono') for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](x + r * 1.15 * Math.cos(a), y + r * 1.15 * Math.sin(a)); }
  else if (forma === 'gota') { ctx.moveTo(x, y - r * 1.6); ctx.quadraticCurveTo(x + r * 1.2, y - r * 0.2, x, y + r); ctx.quadraticCurveTo(x - r * 1.2, y - r * 0.2, x, y - r * 1.6); }
  else { ctx.moveTo(x, y - r * 1.2); ctx.lineTo(x + r * 1.2, y + r); ctx.lineTo(x - r * 1.2, y + r); }
  ctx.closePath();
  ctx.fill();
}

type Props = { selecionadoId: number | null; aoSelecionar: (id: number | null) => void };

export default function MapaEstado({ selecionadoId, aoSelecionar }: Props) {
  const [dados, setDados] = useState<Panorama | null>(null);
  const [erro, setErro] = useState(false);
  const [filtro, setFiltro] = useState<Record<Categoria, boolean>>({ ubs: true, upa: true, hospital: true, caps: true, maternidade: true, policlinica: true });
  const [sobre, setSobre] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const jaAnimou = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  // Posição do alfinete do município escolhido (centro do contorno dele), para achá-lo mesmo se for pequeno.
  const [alfinete, setAlfinete] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    fetch(rotaApi('/api/panorama'), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setDados)
      .catch((e) => e.name !== 'AbortError' && setErro(true));
    return () => controle.abort();
  }, []);

  const projecao = useMemo(() => (dados ? criarProjecao(dados.municipios, dados.pontos) : null), [dados]);
  const semContornos = dados !== null && dados.municipios.every((m) => !m.geometria);
  const caminhos = useMemo(
    () => (dados && projecao ? dados.municipios.map((m) => ({ id: m.id, d: m.geometria ? caminho(m.geometria, projecao.xy) : '' })) : []),
    [dados, projecao],
  );
  // Ordem de aparição "embaralhada" mas fixa: os pontos acendem espalhados pelo estado.
  const ordem = useMemo(() => {
    if (!dados) return [];
    return dados.pontos.map((_, i) => i).sort((a, b) => ((a * 2654435761) % 4093) - ((b * 2654435761) % 4093));
  }, [dados]);

  // Desenho dos pontos: na primeira vez, em sequência (1,8 s); depois de mudar filtro, de uma vez.
  useEffect(() => {
    if (!dados || !projecao || !canvas.current || !caixa.current) return;
    const tela = canvas.current;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    let quadro = 0;
    const desenhar = (ate: number, desde = 0) => {
      const escala = tela.width / LARGURA;
      for (let n = desde; n < ate; n++) {
        const [lon, lat, ci] = dados.pontos[ordem[n]];
        const cat = dados.categorias[ci];
        if (!filtro[cat]) continue;
        const [x, y] = projecao.xy(lon, lat);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = COR_NO_MAPA[cat];
        desenharForma(ctx, CATEGORIAS[cat].forma, x * escala, y * escala, Math.max(1.6, 2.4 * escala));
      }
      ctx.globalAlpha = 1;
    };
    const redimensionar = () => {
      const largura = caixa.current!.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      tela.width = Math.round(largura * dpr);
      tela.height = Math.round((largura * projecao.altura * dpr) / LARGURA);
      tela.style.width = `${largura}px`;
      tela.style.height = `${(largura * projecao.altura) / LARGURA}px`;
      ctx.clearRect(0, 0, tela.width, tela.height);
      if (jaAnimou.current || prefereMenosMovimento()) {
        jaAnimou.current = true;
        desenhar(dados.pontos.length);
        return;
      }
      jaAnimou.current = true;
      const inicio = performance.now();
      let feitos = 0;
      const passo = (agora: number) => {
        // O horário do quadro pode vir um pouco ANTES de "inicio": sem o Math.max, t ficaria negativo
        // e o desenho tentaria ler pontos de índice negativo.
        const t = Math.min(1, Math.max(0, (agora - inicio) / 1800));
        const alvo = Math.round(dados.pontos.length * (1 - Math.pow(1 - t, 2)));
        desenhar(alvo, feitos);
        feitos = alvo;
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    };
    redimensionar();
    // O ResizeObserver avisa uma vez logo no início: só redesenha quando a largura mudou de verdade,
    // senão cancelaria a animação dos pontos acendendo.
    let larguraAtual = caixa.current.clientWidth;
    const obs = new ResizeObserver(() => {
      const nova = caixa.current?.clientWidth ?? larguraAtual;
      if (Math.abs(nova - larguraAtual) < 1) return;
      larguraAtual = nova;
      cancelAnimationFrame(quadro);
      jaAnimou.current = true;
      redimensionar();
    });
    obs.observe(caixa.current);
    return () => {
      cancelAnimationFrame(quadro);
      obs.disconnect();
    };
  }, [dados, projecao, ordem, filtro]);

  useLayoutEffect(() => {
    const el = selecionadoId == null ? null : svgRef.current?.querySelector<SVGPathElement>(`[data-municipio="${selecionadoId}"]`);
    if (!el) return setAlfinete(null);
    const b = el.getBBox();
    setAlfinete({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  }, [selecionadoId, caminhos]);

  if (erro || semContornos || (dados && !projecao)) {
    return (
      <div className="impresso flex flex-col items-center gap-3 rounded-campo px-4 py-12 text-center" role="alert">
        <Norte estado="preocupado" tamanho={100} decorativo />
        <p className="text-lg font-semibold">Não conseguimos carregar o mapa agora.</p>
        <p className="text-texto-sec">A busca continua funcionando. Tente recarregar em instantes.</p>
      </div>
    );
  }
  if (!dados || !projecao) {
    return (
      <div className="impresso rounded-campo">
        <Carregando texto="Desenhando o mapa do estado..." />
      </div>
    );
  }

  const destaque = selecionadoId ?? sobre;
  const escolhido = dados.municipios.find((m) => m.id === selecionadoId) ?? null;
  const municipio = dados.municipios.find((m) => m.id === destaque) ?? null;
  const totalEstado = dados.municipios.reduce((s, m) => s + m.unidades, 0);
  const popEstado = dados.municipios.reduce((s, m) => s + (m.populacao ?? 0), 0);
  const painel = municipio
    ? { titulo: municipio.nome, total: municipio.unidades, pop: municipio.populacao, cats: municipio.por_categoria }
    : {
        titulo: 'Estado do Rio de Janeiro',
        total: totalEstado,
        pop: popEstado,
        cats: dados.municipios.reduce<Partial<Record<Categoria, number>>>((acc, m) => {
          for (const [c, n] of Object.entries(m.por_categoria)) acc[c as Categoria] = (acc[c as Categoria] ?? 0) + (n ?? 0);
          return acc;
        }, {}),
      };

  return (
    <div>
      <div className="impresso relative rounded-campo p-3 sm:p-4">
        <span className="fita -top-3 left-10" aria-hidden="true" />
        {/* Cabeçalho do mapa: o lugar em destaque e os números dele. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-dashed border-borda pb-2">
          <p className="font-titulo text-xl">{painel.titulo}</p>
          <p className="text-sm text-texto-sec">
            <strong className="font-titulo text-lg text-texto">{formato.format(painel.total)}</strong> unidades
            {painel.pop ? (
              <>
                {' · '}
                <strong className="font-titulo text-lg text-texto">{formato1.format((painel.total / painel.pop) * 10000)}</strong> por 10 mil hab.
              </>
            ) : null}
          </p>
        </div>
        {/* Só a escolha feita de propósito é anunciada (passar o mouse não enche o leitor de tela de falas). */}
        <p className="sr-only" aria-live="polite">
          {escolhido ? `${escolhido.nome}: ${formato.format(escolhido.unidades)} unidades.` : ''}
        </p>
        <div ref={caixa} className="relative mt-2" onMouseLeave={() => setSobre(null)}>
          <svg ref={svgRef} viewBox={`0 0 ${LARGURA} ${projecao.altura.toFixed(0)}`} className="block h-auto w-full" aria-hidden="true">
            <g filter="url(#mao)">
              {caminhos.map((c) => {
                const ativo = c.id === destaque;
                return (
                  <path
                    key={c.id}
                    d={c.d}
                    data-municipio={c.id}
                    onMouseEnter={() => setSobre(c.id)}
                    onClick={() => aoSelecionar(c.id === selecionadoId ? null : c.id)}
                    className="cursor-pointer transition-[fill] duration-200"
                    fill={ativo ? 'var(--c-mapa-ativo)' : 'var(--c-mapa-terra)'}
                    stroke="var(--c-texto)"
                    strokeWidth={ativo ? 2 : 0.7}
                  />
                );
              })}
            </g>
            {/* Rosa dos ventos e escala, como num mapa impresso. */}
            <g transform={`translate(${LARGURA - 70} ${projecao.altura - 70})`} fill="none" stroke="var(--c-texto)" strokeWidth="2">
              <circle r="32" fill="var(--c-superficie)" />
              <path d="M0-28 6 0 0 28-6 0Z" fill="var(--c-superficie-2)" />
              <path d="M0-28 6 0-6 0Z" fill="#E8A33D" />
              <text y="-38" textAnchor="middle" fontFamily="var(--font-titulo)" fontSize="17" fill="var(--c-texto)" stroke="none">
                N
              </text>
            </g>
          </svg>
          <canvas ref={canvas} className="pointer-events-none absolute left-0 top-0" />
          {/* Alfinete do município escolhido numa camada acima dos pontos (o canvas fica por cima do mapa). */}
          {escolhido && alfinete && (
            <svg viewBox={`0 0 ${LARGURA} ${projecao.altura.toFixed(0)}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              <g transform={`translate(${alfinete.x} ${alfinete.y}) scale(1.7)`}>
                <g className="aparecer">
                  <path d="M0 0 C-9 -14 -14 -20 -14 -28 a14 14 0 0 1 28 0 C14 -20 9 -14 0 0Z" fill="#E8A33D" stroke="var(--c-texto)" strokeWidth="2" />
                  <circle cy="-28" r="5" fill="var(--c-superficie)" stroke="var(--c-texto)" strokeWidth="1.5" />
                  <text x="18" y="-32" fontFamily="var(--font-titulo)" fontSize="20" fill="var(--c-texto)" stroke="var(--c-superficie)" strokeWidth="5" paintOrder="stroke">
                    {escolhido.nome}
                  </text>
                </g>
              </g>
            </svg>
          )}
        </div>
        {/* Legenda que também filtra: tocar liga e desliga o tipo no mapa. */}
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-dashed border-borda pt-2" role="group" aria-label="Mostrar no mapa">
          {dados.categorias.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={filtro[c]}
              onClick={() => setFiltro((f) => ({ ...f, [c]: !f[c] }))}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-pilula px-2.5 text-sm font-semibold transition-[scale,opacity] duration-150 active:scale-[0.96] ${
                filtro[c] ? 'text-texto' : 'text-texto-sec line-through opacity-70'
              }`}
            >
              <IconeCategoria categoria={c} tamanho={16} />
              {CATEGORIAS[c].nomeCurto}
              <span className="tabular-nums text-texto-sec">{formato.format(painel.cats[c] ?? 0)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <div>
          <label className="block text-sm font-semibold" htmlFor="escolha-municipio-mapa">
            Ver no mapa
          </label>
          <select
            id="escolha-municipio-mapa"
            value={selecionadoId ?? ''}
            onChange={(e) => aoSelecionar(e.target.value ? Number(e.target.value) : null)}
            className="mt-1 min-h-11 w-full rounded-campo border-[1.5px] border-borda bg-superficie px-3"
          >
            <option value="">Estado inteiro</option>
            {dados.municipios.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-2 text-xs text-texto-sec">
          Fonte: {dados.fonte.nome}, atualizado em {formatarData(dados.fonte.atualizado_em)}
          {dados.modo === 'offline' ? ' (modo offline)' : ''}.
        </p>
      </div>

      <details className="mt-3 min-w-0 overflow-hidden rounded-campo border border-borda bg-superficie p-3">
        <summary className="cursor-pointer text-sm font-semibold">Ver os números em tabela (alternativa ao mapa)</summary>
        <div className="mt-3 max-h-80 overflow-auto" tabIndex={0} role="region" aria-label="Tabela de unidades por município">
          <table className="w-full min-w-[560px] text-left text-sm">
            <caption className="sr-only">Unidades de saúde por município do estado do Rio de Janeiro</caption>
            <thead className="sticky top-0 bg-superficie-2">
              <tr>
                <th className="px-2 py-2">Município</th>
                <th className="px-2 py-2 text-right">Unidades</th>
                <th className="px-2 py-2 text-right">Por 10 mil hab.</th>
                {dados.categorias.map((c) => (
                  <th key={c} className="px-2 py-2 text-right">
                    {CATEGORIAS[c].nomeCurto}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dados.municipios.map((m) => (
                <tr key={m.id} className="border-t border-borda">
                  <th scope="row" className="px-2 py-1.5 font-medium">
                    {m.nome}
                  </th>
                  <td className="px-2 py-1.5 text-right tabular-nums">{formato.format(m.unidades)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{m.populacao ? formato1.format((m.unidades / m.populacao) * 10000) : '—'}</td>
                  {dados.categorias.map((c) => (
                    <td key={c} className="px-2 py-1.5 text-right tabular-nums">
                      {formato.format(m.por_categoria[c] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
