// Modo claro/escuro. Sem escolha salva, segue o sistema; ao clicar no botão, a escolha fica salva
// neste navegador (localStorage, só uma preferência visual, nada pessoal). O script em index.html
// aplica o tema antes da página aparecer, para não "piscar" claro antes de ficar escuro.
import { useCallback, useEffect, useState } from 'react';

export type Tema = 'claro' | 'escuro';
const CHAVE = 'bussola-tema';

function temaDoSistema(): Tema {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}

function lerEscolha(): Tema | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'claro' || v === 'escuro' ? v : null;
  } catch {
    return null; // navegação privada ou armazenamento bloqueado: segue o sistema
  }
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(() => lerEscolha() ?? temaDoSistema());

  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  // Sem escolha salva, acompanha a troca de tema do sistema.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const mudou = () => {
      if (!lerEscolha()) setTema(mq.matches ? 'escuro' : 'claro');
    };
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, []);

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
