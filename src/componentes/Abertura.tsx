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
      className={`palco grao fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 ${saindo ? 'abertura--saindo' : ''}`}
    >
      <div className="absolute h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(242,165,65,0.3),transparent_65%)] blur-2xl" />
      <Logo tamanho={148} animado angulo={180} sobreEscuro className="relative" />
      <p className="aparecer relative font-titulo text-4xl font-extrabold text-white" style={{ animationDelay: '0.55s' }}>
        Bússola <span className="text-[#8FD0FF]">SUS</span>
      </p>
      <p className="aparecer relative text-texto-noite-sec" style={{ animationDelay: '0.75s' }}>
        A porta certa do SUS no estado do Rio
      </p>
    </div>
  );
}
