// Regra de design: no computador (tela larga), a primeira seção cabe inteira na tela, sem rolar.
// Este gancho mede o espaço que sobra entre o topo da seção e a faixa fixa do rodapé e devolve essa altura.
// No celular devolve null (lá a página rola normalmente, com o mapa abaixo da busca).
import { useEffect, useState, type RefObject } from 'react';

const ALTURA_MINIMA = 540; // abaixo disso (janela muito baixa) é melhor rolar do que espremer

export function useAlturaDaTela(ref: RefObject<HTMLElement | null>, recalcularQuando?: unknown): number | null {
  const [altura, setAltura] = useState<number | null>(null);
  useEffect(() => {
    const medir = () => {
      const el = ref.current;
      if (!el || !window.matchMedia('(min-width: 1024px)').matches) return setAltura(null);
      const topo = el.getBoundingClientRect().top + window.scrollY;
      const faixa = document.querySelector<HTMLElement>('[data-faixa-fixa]')?.offsetHeight ?? 0;
      setAltura(Math.max(ALTURA_MINIMA, window.innerHeight - topo - faixa));
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [ref, recalcularQuando]);
  return altura;
}
