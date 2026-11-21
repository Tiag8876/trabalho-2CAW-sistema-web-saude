// Modo claro/escuro. O padrão é sempre o claro (melhor leitura para quem enxerga menos); ao clicar no botão, a escolha fica salva
// neste navegador (localStorage, só uma preferência visual, nada pessoal). O script em index.html
// aplica o tema antes da página aparecer, para não "piscar" claro antes de ficar escuro.
import { useCallback, useEffect, useState } from 'react';

export type Tema = 'claro' | 'escuro';
const CHAVE = 'bussola-tema';

function lerEscolha(): Tema | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'claro' || v === 'escuro' ? v : null;
  } catch {
    return null; // navegação privada ou armazenamento bloqueado: fica no claro
  }
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => lerEscolha() ?? 'claro');

  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  const alternar = useCallback(() => {
    setTema((atual) => {
      const novo = atual === 'escuro' ? 'claro' : 'escuro';
      try {
        localStorage.setItem(CHAVE, novo);
      } catch {
        /* sem armazenamento: vale só nesta visita */
      }
      return novo;
    });
  }, []);

  return { tema, alternar };
}
