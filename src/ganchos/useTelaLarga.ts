// Diz se a tela é larga (computador, a partir de 1024 px) ou estreita (celular e tablet em pé).
// No celular o mapa é a tela inteira (estilo app de mapas); no computador, busca e mapa ficam lado a lado.
import { useEffect, useState } from 'react';

const CONSULTA = '(min-width: 1024px)';

export function useTelaLarga(): boolean {
  const [larga, setLarga] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(CONSULTA);
    const mudou = () => setLarga(mq.matches);
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);
  return larga;
}
