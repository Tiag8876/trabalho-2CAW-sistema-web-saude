// Diz se é um celular de tela baixa (até 760 px de altura visível, como o iPhone com a barra do Safari).
// Mesma regra da variante "baixa" do CSS (src/index.css): aqui serve para mostrar menos linhas na folha do mapa.
import { useEffect, useState } from 'react';

const CONSULTA = '(max-width: 1023px) and (max-height: 760px)';

export function useTelaBaixa(): boolean {
  const [baixa, setBaixa] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(CONSULTA);
    const mudou = () => setBaixa(mq.matches);
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);
  return baixa;
}
