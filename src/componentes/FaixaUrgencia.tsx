// Faixa de urgência: SAMU 192 em destaque, sempre com o Norte em alerta apontando para o botão de ligar.
// Aparece no início, no questionário e no chatbot quando houver sinal de urgência.
import { useId } from 'react';
import { Norte } from './Norte';
import { Botao } from './Botao';

export function FaixaUrgencia({ titulo = 'É uma emergência?' }: { titulo?: string }) {
  const id = useId(); // único: a faixa pode aparecer mais de uma vez na mesma tela
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col items-center gap-4 rounded-cartao border-2 border-urgencia bg-urgencia-fundo p-4 text-center sm:flex-row sm:text-left"
    >
      <Norte estado="alerta" tamanho={88} />
      <div className="flex-1">
        <h2 id={id} className="text-t3 font-bold text-urgencia-texto">
          {titulo}
        </h2>
        <p className="mt-1 text-texto">
          Dor no peito, falta de ar, desmaio, sangramento forte, convulsão ou sinais de AVC: não espere, ligue agora.
        </p>
      </div>
      <Botao variante="urgencia" href="tel:192">
        Ligar 192 (SAMU)
      </Botao>
    </section>
  );
}
