// "Usar minha localização": pede a posição ao navegador a cada toque (nunca reaproveita uma antiga) e espera alguns
// segundos pela leitura mais precisa. A posição fica só no navegador (distâncias calculadas aqui); nada é enviado nem gravado.
import { useCallback, useState } from 'react';
import { melhorLeitura, PRECISAO_BOA_M, type Leitura } from '../util/localizacao';

export type Posicao = Leitura;
type Estado = 'parado' | 'pedindo' | 'ok' | 'erro';

const MENSAGENS: Record<number, string> = {
  1: 'A localização está bloqueada para este site. Para liberar, toque no cadeado ao lado do endereço do site e permita "Localização". Ou digite seu CEP.',
  2: 'Não foi possível descobrir sua localização agora. Tente de novo ou digite seu CEP.',
  3: 'A localização demorou demais para responder. Tente de novo ou digite seu CEP.',
};
const ESPERA_MS = 6000; // tempo máximo esperando uma leitura melhor

export function useLocalizacao() {
  const [estado, setEstado] = useState<Estado>('parado');
  const [erro, setErro] = useState<string | null>(null);

  const pedir = useCallback(
    () =>
      new Promise<Posicao | null>((ok) => {
        if (!('geolocation' in navigator)) {
          setEstado('erro');
          setErro('Este navegador não consegue informar a localização. Digite seu CEP ou município.');
          return ok(null);
        }
        setEstado('pedindo');
        setErro(null);
        let melhor: Leitura | null = null;
        let acabou = false;
        const terminar = () => {
          if (acabou) return;
          acabou = true;
          navigator.geolocation.clearWatch(id);
          clearTimeout(relogio);
          if (melhor) {
            setEstado('ok');
            ok(melhor);
          }
        };
        // watchPosition: o navegador manda leituras cada vez melhores (rede, depois GPS no celular); ficamos com a melhor.
        const id = navigator.geolocation.watchPosition(
          (p) => {
            melhor = melhorLeitura(melhor, { lat: p.coords.latitude, lon: p.coords.longitude, precisaoM: p.coords.accuracy });
            if (melhor.precisaoM <= PRECISAO_BOA_M) terminar();
          },
          (e) => {
            if (melhor) return terminar(); // já temos uma leitura: usa ela
            acabou = true;
            navigator.geolocation.clearWatch(id);
            clearTimeout(relogio);
            setEstado('erro');
            setErro(MENSAGENS[e.code] ?? MENSAGENS[2]);
            ok(null);
          },
          { enableHighAccuracy: true, timeout: ESPERA_MS, maximumAge: 0 },
        );
        const relogio = setTimeout(() => {
          if (melhor) terminar();
          else {
            acabou = true;
            navigator.geolocation.clearWatch(id);
            setEstado('erro');
            setErro(MENSAGENS[3]);
            ok(null);
          }
        }, ESPERA_MS);
      }),
    [],
  );

  return { pedir, estado, erro, limparErro: () => setErro(null) };
}
