// Lê o tema que está aplicado agora no <html> (data-tema) e avisa quando ele muda.
// Usado na página do design system para recalcular as cores e o contraste mostrados.
import { useEffect, useState } from 'react';

export function useTemaAtual(): string | undefined {
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema);
  useEffect(() => {
    const obs = new MutationObserver(() => setTema(document.documentElement.dataset.tema));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    return () => obs.disconnect();
  }, []);
  return tema;
}
