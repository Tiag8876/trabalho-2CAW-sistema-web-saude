// Revela o conteúdo quando ele entra na tela: marca os elementos com data-revelar e este gancho
// acrescenta data-revelado quando cada um aparece (o CSS faz o "subir e aparecer").
// Usa IntersectionObserver, que o navegador executa sem pesar a rolagem.
import { useEffect } from 'react';

export function useRevelar(dependencia?: unknown) {
  useEffect(() => {
    const elementos = document.querySelectorAll<HTMLElement>('[data-revelar]:not([data-revelado])');
    if (!('IntersectionObserver' in window)) {
      elementos.forEach((el) => el.setAttribute('data-revelado', ''));
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            e.target.setAttribute('data-revelado', '');
            obs.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    elementos.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [dependencia]);
}
