// Busca uma vez em /api/fontes de onde vêm os dados e de quando são, e compartilha com todas as telas.
// É daí que sai a linha "Fonte: ..., atualizado em ..." e o aviso de modo offline.
// Se a própria API falhar, usa a data das amostras reais embutidas (plano B do front).
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { rotaApi } from './teste';

export const DATA_AMOSTRA = '2026-11-18';

type Carga = { fonte: string; arquivo_modificado_em?: string | null; coletado_em?: string | null; is_teste?: boolean };
export type InfoFontes = {
  estado: 'carregando' | 'pronto';
  modo: 'online' | 'offline';
  cnes: string | null; // data do arquivo do CNES
  ibge: string | null; // data da coleta do IBGE
  contemTeste: boolean;
};

const inicial: InfoFontes = { estado: 'carregando', modo: 'online', cnes: null, ibge: null, contemTeste: false };
const Contexto = createContext<InfoFontes>(inicial);

export function ProvedorFontes({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<InfoFontes>(inicial);
  useEffect(() => {
    const controle = new AbortController();
    fetch(rotaApi('/api/fontes'), { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: { modo: 'online' | 'offline'; contem_dados_teste?: boolean; dados: Carga[] }) => {
        const cnes = d.dados.find((c) => c.fonte === 'cnes');
        const ibge = d.dados.find((c) => c.fonte === 'ibge');
        setInfo({
          estado: 'pronto',
          modo: d.modo,
          cnes: cnes?.arquivo_modificado_em ?? cnes?.coletado_em ?? null,
          ibge: ibge?.coletado_em ?? null,
          contemTeste: Boolean(d.contem_dados_teste),
        });
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        setInfo({ estado: 'pronto', modo: 'offline', cnes: DATA_AMOSTRA, ibge: DATA_AMOSTRA, contemTeste: false });
      });
    return () => controle.abort();
  }, []);
  return <Contexto.Provider value={info}>{children}</Contexto.Provider>;
}

export function useFontes(): InfoFontes {
  return useContext(Contexto);
}
