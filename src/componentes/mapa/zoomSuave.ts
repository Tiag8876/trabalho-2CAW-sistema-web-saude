// Zoom contínuo com a rodinha do mouse ou o trackpad: em vez de pular de nível em nível (o que faz o mapa "piscar"),
// o mapa desliza até o zoom pedido, preso ao ponto onde está o cursor. Substitui o zoom de rodinha padrão do Leaflet.
import L from 'leaflet';

const SENSIBILIDADE = 0.0022; // quanto de zoom cada "passo" da rodinha pede
const SUAVIDADE = 0.28; // fração do caminho andada a cada quadro (maior = mais rápido)

export function ligarZoomSuave(mapa: L.Map): () => void {
  mapa.scrollWheelZoom.disable();
  const caixa = mapa.getContainer();
  let alvo = mapa.getZoom();
  let ancora: L.LatLng | null = null;
  let ponto: L.Point | null = null;
  let quadro = 0;

  const passo = () => {
    quadro = 0;
    if (!ancora || !ponto) return;
    const atual = mapa.getZoom();
    const falta = alvo - atual;
    const novo = Math.abs(falta) < 0.01 ? alvo : atual + falta * SUAVIDADE;
    // Mantém sob o cursor o mesmo lugar do mapa enquanto o zoom muda.
    const centro = mapa.unproject(mapa.project(ancora, novo).subtract(ponto.subtract(mapa.getSize().divideBy(2))), novo);
    mapa.setView(centro, novo, { animate: false });
    if (novo !== alvo) quadro = requestAnimationFrame(passo);
  };

  const aoRolar = (e: WheelEvent) => {
    e.preventDefault(); // a rodinha sobre o mapa aproxima o mapa, não rola a página
    if (!quadro) alvo = mapa.getZoom();
    const delta = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    alvo = Math.max(mapa.getMinZoom(), Math.min(mapa.getMaxZoom(), alvo - delta * SENSIBILIDADE));
    ponto = mapa.mouseEventToContainerPoint(e);
    ancora = mapa.containerPointToLatLng(ponto);
    if (!quadro) quadro = requestAnimationFrame(passo);
  };

  caixa.addEventListener('wheel', aoRolar, { passive: false });
  return () => {
    caixa.removeEventListener('wheel', aoRolar);
    if (quadro) cancelAnimationFrame(quadro);
    mapa.scrollWheelZoom.enable();
  };
}
