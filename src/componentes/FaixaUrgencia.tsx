// Faixa de urgência: o 192 como um carimbo, o Norte em alerta e o botão de ligar.
// Aparece no início, no questionário e no chatbot quando houver sinal de urgência.
import { useId } from 'react';
import { Norte } from './Norte';

export function FaixaUrgencia({ titulo = 'É uma emergência?' }: { titulo?: string }) {
  const id = useId(); // único: a faixa pode aparecer mais de uma vez na mesma tela
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col items-center gap-5 rounded-cartao border-[1.5px] border-urgencia bg-urgencia-fundo p-5 text-center sm:flex-row sm:p-6 sm:text-left"
    >
      <div className="flex shrink-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="grid h-24 w-24 -rotate-6 place-items-center rounded-full border-[2.5px] border-urgencia font-titulo text-3xl font-semibold text-urgencia-texto outline-[1.5px] outline-dashed outline-urgencia -outline-offset-[9px]"
        >
          192
        </span>
        <Norte estado="alerta" tamanho={76} />
      </div>
      <div className="flex-1">
        <h2 id={id} className="font-titulo text-t2">
          {titulo}
        </h2>
        <p className="mt-1 text-texto-sec">Dor no peito, falta de ar, desmaio, sangramento forte, convulsão ou sinais de AVC: não espere, ligue agora.</p>
      </div>
      <a
        href="tel:192"
        className="inline-flex min-h-12 shrink-0 items-center rounded-campo bg-urgencia px-5 font-extrabold text-sobre-escuro no-underline transition-[scale] duration-150 active:scale-[0.97]"
      >
        Ligar 192 (SAMU)
      </a>
    </section>
  );
}
