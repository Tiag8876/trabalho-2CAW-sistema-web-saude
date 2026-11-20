// Número que "conta" de 0 até o valor quando aparece na tela (1,6 s, desacelerando no fim).
// O leitor de tela recebe o número final direto (texto escondido), e quem pede menos movimento vê o valor parado.
import { useEffect, useRef, useState } from 'react';
import { prefereMenosMovimento } from '../ganchos/useMenosMovimento';

const formato = new Intl.NumberFormat('pt-BR');

export function Contador({ valor, duracao = 1600 }: { valor: number; duracao?: number }) {
  const [mostrado, setMostrado] = useState(() => (prefereMenosMovimento() ? valor : 0));
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (prefereMenosMovimento() || !('IntersectionObserver' in window)) {
      setMostrado(valor);
      return;
    }
    let quadro = 0;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const inicio = performance.now();
      const passo = (agora: number) => {
        // Math.max: o horário do quadro pode vir um pouco antes de "inicio" (evita número negativo).
        const t = Math.min(1, Math.max(0, (agora - inicio) / duracao));
        const suave = 1 - Math.pow(1 - t, 3); // desacelera no fim
        setMostrado(Math.round(valor * suave));
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    });
    if (ref.current) obs.observe(ref.current);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [valor, duracao]);

  return (
    <span ref={ref}>
      <span aria-hidden="true" className="tabular-nums">
        {formato.format(mostrado)}
      </span>
      <span className="sr-only">{formato.format(valor)}</span>
    </span>
  );
}
