// "Usar minha localização": pede a permissão do navegador e devolve a posição do aparelho.
// A posição fica só no navegador (usada para calcular distâncias aqui mesmo); nada é enviado nem gravado.
import { useCallback, useState } from 'react';

export type Posicao = { lat: number; lon: number; precisaoM: number };
type Estado = 'parado' | 'pedindo' | 'ok' | 'erro';

const MENSAGENS: Record<number, string> = {
  1: 'Você não deu permissão para usar a localização. Dá para liberar nas configurações do navegador ou buscar pelo município ou CEP.',
  2: 'Não foi possível descobrir sua localização agora. Tente de novo ou busque pelo município ou CEP.',
  3: 'A localização demorou demais para responder. Tente de novo ou busque pelo município ou CEP.',
};

export function useLocalizacao() {
  const [estado, setEstado] = useState<Estado>('parado');
  const [erro, setErro] = useState<string | null>(null);

  const pedir = useCallback(
    () =>
      new Promise<Posicao | null>((ok) => {
        if (!('geolocation' in navigator)) {
          setEstado('erro');
          setErro('Este navegador não consegue informar a localização. Busque pelo município ou CEP.');
          return ok(null);
        }
        setEstado('pedindo');
        setErro(null);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            setEstado('ok');
            ok({ lat: p.coords.latitude, lon: p.coords.longitude, precisaoM: p.coords.accuracy });
          },
          (e) => {
            setEstado('erro');
            setErro(MENSAGENS[e.code] ?? MENSAGENS[2]);
            ok(null);
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
        );
      }),
    [],
  );

  return { pedir, estado, erro, limparErro: () => setErro(null) };
}
