// Mapa do estado do RJ "aceso": o contorno dos 92 municípios (IBGE) em SVG e as 4 mil unidades (CNES) em canvas.
// O canvas desenha milhares de pontos sem pesar; cada tipo de unidade tem cor E forma (círculo, losango...).
// Os pontos surgem em sequência; quem pede menos movimento vê todos de uma vez.
// Alternativa sem mapa: a lista de seleção e a tabela com os mesmos números (para teclado e leitor de tela).
// Carregado sob demanda (lazy): só baixa os dados quando a pessoa chega nesta parte da página.
import { useEffect, useMemo, useRef, useState } from 'react';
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

// Cores mais vivas para o fundo escuro do mapa (as formas continuam as mesmas da legenda).
export const COR_NO_MAPA: Record<Categoria, string> = {
  ubs: '#5FD3A4',
  upa: '#FF8A65',
  hospital: '#7CC4F2',
  caps: '#B9A0EC',
  maternidade: '#F59AC4',
  policlinica: '#FFD27E',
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
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = COR_NO_MAPA[cat];
        ctx.beginPath();
        ctx.arc(x * escala, y * escala, 5 * escala * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.95;
        desenharForma(ctx, CATEGORIAS[cat].forma, x * escala, y * escala, 2.2 * escala * 1.6);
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

  if (erro || semContornos || (dados && !projecao)) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
        <Norte estado="preocupado" tamanho={110} decorativo />
        <p className="text-lg font-semibold">Não conseguimos carregar o mapa agora.</p>
        <p className="text-texto-noite-sec">Os outros números da página continuam valendo. Tente recarregar em instantes.</p>
      </div>
    );
  }
  if (!dados || !projecao) {
    return (
      <div className="py-16 text-texto-noite-sec">
        <Carregando texto="Acendendo as unidades no mapa..." />
      </div>
    );
  }

  const destaque = selecionadoId ?? sobre;
  const escolhido = dados.municipios.find((m) => m.id === selecionadoId) ?? null;
  const municipio = dados.municipios.find((m) => m.id === destaque) ?? null;
  const totalEstado = dados.municipios.reduce((s, m) => s + m.unidades, 0);
  const popEstado = dados.municipios.reduce((s, m) => s + (m.populacao ?? 0), 0);
  const painel = municipio
    ? { titulo: municipio.nome, sub: 'Município', total: municipio.unidades, pop: municipio.populacao, cats: municipio.por_categoria }
    : {
        titulo: 'Estado do Rio de Janeiro',
        sub: `${dados.municipios.length} municípios`,
        total: totalEstado,
        pop: popEstado,
        cats: dados.municipios.reduce<Partial<Record<Categoria, number>>>((acc, m) => {
          for (const [c, n] of Object.entries(m.por_categoria)) acc[c as Categoria] = (acc[c as Categoria] ?? 0) + (n ?? 0);
          return acc;
        }, {}),
      };
  const maior = Math.max(1, ...dados.categorias.map((c) => painel.cats[c] ?? 0));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
      <div>
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Mostrar no mapa">
          {dados.categorias.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={filtro[c]}
              onClick={() => setFiltro((f) => ({ ...f, [c]: !f[c] }))}
              className={`inline-flex min-h-11 items-center gap-2 rounded-pilula border px-3.5 text-sm font-semibold transition-[scale,background-color,opacity] duration-150 active:scale-[0.97] ${
                filtro[c] ? 'border-white/25 bg-white/10 text-white' : 'border-white/10 bg-transparent text-texto-noite-sec opacity-60'
              }`}
            >
              <IconeCategoria categoria={c} tamanho={18} />
              {CATEGORIAS[c].nomeCurto}
              <span aria-hidden="true">{filtro[c] ? '✓' : ''}</span>
            </button>
          ))}
        </div>
        <div ref={caixa} className="relative" onMouseLeave={() => setSobre(null)}>
          <svg viewBox={`0 0 ${LARGURA} ${projecao.altura.toFixed(0)}`} className="block h-auto w-full" aria-hidden="true">
            <defs>
              <filter id="brilho-contorno" x="-5%" y="-5%" width="110%" height="110%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>
            <g filter="url(#brilho-contorno)" opacity="0.5">
              {caminhos.map((c) => (
                <path key={c.id} d={c.d} fill="#0E5A8A" />
              ))}
            </g>
            {caminhos.map((c) => {
              const ativo = c.id === destaque;
              return (
                <path
                  key={c.id}
                  d={c.d}
                  onMouseEnter={() => setSobre(c.id)}
                  onClick={() => aoSelecionar(c.id === selecionadoId ? null : c.id)}
                  className="cursor-pointer transition-[fill,stroke] duration-200"
                  fill={ativo ? 'rgba(242,165,65,0.22)' : 'rgba(10,52,82,0.85)'}
                  stroke={ativo ? '#F2A541' : 'rgba(143,208,255,0.35)'}
                  strokeWidth={ativo ? 2.5 : 0.8}
                />
              );
            })}
          </svg>
          <canvas ref={canvas} className="pointer-events-none absolute left-0 top-0" />
        </div>
      </div>

      <aside className="vidro rounded-painel p-5" aria-label="Números do lugar escolhido">
        {/* Só a escolha feita de propósito é anunciada (passar o mouse não enche o leitor de tela de falas). */}
        <p className="sr-only" aria-live="polite">
          {escolhido ? `${escolhido.nome}: ${formato.format(escolhido.unidades)} unidades.` : ''}
        </p>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-texto-noite-sec">{painel.sub}</p>
        <h3 className="mt-1 font-titulo text-t2 font-extrabold text-white">{painel.titulo}</h3>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-cartao bg-white/5 p-3">
            <p className="font-titulo text-3xl font-extrabold text-white tabular-nums">{formato.format(painel.total)}</p>
            <p className="text-sm text-texto-noite-sec">unidades no mapa</p>
          </div>
          <div className="rounded-cartao bg-white/5 p-3">
            <p className="font-titulo text-3xl font-extrabold text-white tabular-nums">
              {painel.pop ? formato1.format((painel.total / painel.pop) * 10000) : '—'}
            </p>
            <p className="text-sm text-texto-noite-sec">por 10 mil habitantes</p>
          </div>
        </div>
        <ul className="mt-5 space-y-2.5">
          {dados.categorias.map((c) => {
            const n = painel.cats[c] ?? 0;
            return (
              <li key={c} className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 text-sm">
                <IconeCategoria categoria={c} tamanho={18} />
                <span>
                  <span className="block text-texto-noite">{CATEGORIAS[c].nomeCurto}</span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-pilula bg-white/10" aria-hidden="true">
                    <span className="block h-full rounded-pilula transition-[width] duration-500" style={{ width: `${(n / maior) * 100}%`, background: COR_NO_MAPA[c] }} />
                  </span>
                </span>
                <span className="font-bold tabular-nums text-white">{formato.format(n)}</span>
              </li>
            );
          })}
        </ul>
        {painel.pop != null && painel.pop > 0 && (
          <p className="mt-4 text-sm text-texto-noite-sec">População (Censo 2022): {formato.format(painel.pop)} pessoas.</p>
        )}
        <label className="mt-5 block text-sm font-semibold text-texto-noite" htmlFor="escolha-municipio-mapa">
          Escolher município
        </label>
        <select
          id="escolha-municipio-mapa"
          value={selecionadoId ?? ''}
          onChange={(e) => aoSelecionar(e.target.value ? Number(e.target.value) : null)}
          className="no-escuro mt-1.5 min-h-11 w-full rounded-campo border border-white/20 bg-[#06233A] px-3 text-white"
        >
          <option value="">Estado inteiro</option>
          {dados.municipios.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
        <p className="mt-4 text-xs text-texto-noite-sec">
          Fonte: {dados.fonte.nome}, atualizado em {formatarData(dados.fonte.atualizado_em)}
          {dados.modo === 'offline' ? ' (modo offline)' : ''}. Unidades ativas dos tipos mostrados, com e sem atendimento SUS.
        </p>
      </aside>

      <details className="no-escuro rounded-cartao border border-white/15 bg-white/5 p-4 lg:col-span-2">
        <summary className="cursor-pointer font-semibold text-white">Ver os números em tabela (alternativa ao mapa)</summary>
        <div className="mt-3 max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="Tabela de unidades por município">
          <table className="w-full min-w-[560px] text-left text-sm">
            <caption className="sr-only">Unidades de saúde por município do estado do Rio de Janeiro</caption>
            <thead className="sticky top-0 bg-[#072A45] text-texto-noite">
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
                <tr key={m.id} className="border-t border-white/10 text-texto-noite">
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
