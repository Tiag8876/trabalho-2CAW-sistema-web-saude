// Faixa de urgência: SAMU 192 em destaque, sempre com o Norte em alerta apontando para o botão de ligar.
// Aparece no início, no questionário e no chatbot quando houver sinal de urgência.
import { useId } from 'react';
import { Norte } from './Norte';

export function FaixaUrgencia({ titulo = 'É uma emergência?' }: { titulo?: string }) {
  const id = useId(); // único: a faixa pode aparecer mais de uma vez na mesma tela
  return (
    <section
      aria-labelledby={id}
      className="no-escuro relative overflow-hidden rounded-painel bg-gradient-to-br from-[#7A1F05] via-[#A3300A] to-[#B93A0E] p-6 text-white shadow-elevada sm:p-8"
    >
      {/* Ondas de "sinal" saindo do número, só decorativas e paradas para quem pede menos movimento. */}
      <svg className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 opacity-25" viewBox="0 0 200 200" aria-hidden="true">
        {[30, 55, 80, 100].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#FFD2C2" strokeWidth="2" />
        ))}
      </svg>
      <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <div className="shrink-0 rounded-full bg-white/95 p-2 shadow-elevada">
          <Norte estado="alerta" tamanho={92} />
        </div>
        <div className="flex-1">
          <h2 id={id} className="font-titulo text-t2 font-extrabold">
            {titulo}
          </h2>
          <p className="mt-2 max-w-xl text-white/90">
            Dor no peito, falta de ar, desmaio, sangramento forte, convulsão ou sinais de AVC: não espere, ligue agora.
          </p>
        </div>
        <a
          href="tel:192"
          className="group inline-flex min-h-14 shrink-0 items-center gap-3 rounded-pilula bg-white px-6 font-titulo text-xl font-extrabold text-[#8F2C0A] no-underline shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)] transition-[scale,box-shadow] duration-150 hover:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.6)] active:scale-[0.97]"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8Z" />
          </svg>
          Ligar 192 (SAMU)
        </a>
      </div>
    </section>
  );
}
