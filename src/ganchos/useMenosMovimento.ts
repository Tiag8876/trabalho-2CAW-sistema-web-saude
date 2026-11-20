// Diz se a pessoa pediu "reduzir movimento" no sistema (prefers-reduced-motion).
// Usado para não mostrar a abertura animada e trocar animações por versões estáticas.
import { useEffect, useState } from 'react';

const CONSULTA = '(prefers-reduced-motion: reduce)';

export function prefereMenosMovimento(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA).matches;
}

export function useMenosMovimento(): boolean {
  const [reduzir, setReduzir] = useState(prefereMenosMovimento);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(CONSULTA);
    const mudou = () => setReduzir(mq.matches);
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);
  return reduzir;
}
