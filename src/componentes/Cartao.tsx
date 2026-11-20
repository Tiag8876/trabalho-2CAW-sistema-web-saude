// Cartão: a "caixa" padrão das telas (fundo de superfície, borda suave, raio de 14 px e sombra leve).
import type { HTMLAttributes, ReactNode } from 'react';

export function Cartao({ children, className = '', ...resto }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={`rounded-cartao border border-borda bg-superficie p-4 shadow-cartao sm:p-6 ${className}`} {...resto}>
      {children}
    </div>
  );
}
