// Abertura: o logotipo se desenha, a agulha gira e para apontando para baixo (para o conteúdo) e a tela sobe.
// Dura cerca de 1,5 s, aparece uma vez por visita e qualquer toque, clique ou tecla pula na hora.
// Quem pediu menos movimento no sistema não vê a abertura (quem decide isso é o App).
import { useEffect, useRef, useState } from 'react';
import { Logo } from './Logo';

const DURACAO = 1500;
const SAIDA = 350;

export function Abertura({ aoTerminar }: { aoTerminar: () => void }) {
  const [saindo, setSaindo] = useState(false);
  const terminou = useRef(false);

  useEffect(() => {
    const sair = () => {
      if (terminou.current) return;
      terminou.current = true;
      setSaindo(true);
      window.setTimeout(aoTerminar, SAIDA);
    };
    const tempo = window.setTimeout(sair, DURACAO);
    // Pular: qualquer interação encerra a abertura (ela nunca prende a pessoa).
    window.addEventListener('pointerdown', sair);
    window.addEventListener('keydown', sair);
    return () => {
      window.clearTimeout(tempo);
      window.removeEventListener('pointerdown', sair);
      window.removeEventListener('keydown', sair);
    };
  }, [aoTerminar]);

  return (
    <div
      aria-hidden="true"
      data-testid="abertura"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-fundo ${saindo ? 'abertura--saindo' : ''}`}
    >
      <Logo tamanho={132} animado angulo={180} />
      <p className="aparecer font-titulo text-t2 font-bold" style={{ animationDelay: '0.55s' }}>
        Bússola <span className="text-azul-texto">SUS</span>
      </p>
      <p className="aparecer text-texto-sec" style={{ animationDelay: '0.75s' }}>
        A porta certa do SUS no estado do Rio
      </p>
    </div>
  );
}
