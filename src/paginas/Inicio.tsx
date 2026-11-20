// Tela inicial. Nesta etapa mostra a identidade e os caminhos do app; a busca chega na etapa 5,
// o questionário na 6 e o chatbot na 8 (marcados como "em breve", sem fingir que já funcionam).
import { Link } from 'wouter';
import { Norte } from '../componentes/Norte';
import { Cartao } from '../componentes/Cartao';
import { FaixaUrgencia } from '../componentes/FaixaUrgencia';
import { IconeCategoria } from '../componentes/IconeCategoria';
import { CATEGORIAS, ORDEM_CATEGORIAS } from '../dominio/categorias';

// Textura de "carta náutica": círculos e raios finos da rosa dos ventos, atrás do mascote. Só enfeite (aria-hidden).
function CartaNautica() {
  const raios = Array.from({ length: 16 }, (_, i) => (i * 360) / 16);
  return (
    <svg
      aria-hidden="true"
      viewBox="-200 -200 400 400"
      className="pointer-events-none absolute -top-10 left-1/2 h-[340px] w-[340px] -translate-x-1/2 opacity-60 sm:left-auto sm:right-[-60px] sm:translate-x-0"
    >
      <g fill="none" stroke="var(--c-borda)" strokeWidth="1">
        {[60, 110, 160, 196].map((r) => (
          <circle key={r} r={r} strokeDasharray={r === 196 ? '2 6' : undefined} />
        ))}
        {raios.map((a) => (
          <line key={a} x1="0" y1="0" x2={196 * Math.sin((a * Math.PI) / 180)} y2={-196 * Math.cos((a * Math.PI) / 180)} opacity={a % 90 === 0 ? 1 : 0.5} />
        ))}
      </g>
    </svg>
  );
}

const CAMINHOS = [
  { titulo: 'Buscar unidades', texto: 'Por município, CEP ou pela sua localização, com mapa e "como chegar".' },
  { titulo: 'Qual unidade procurar?', texto: 'Algumas perguntas rápidas indicam o tipo de unidade, sem diagnóstico.' },
  { titulo: 'Converse com o Norte', texto: 'Um guia por botões que tira dúvidas sobre o SUS, sem coletar nada seu.' },
];

export function Inicio() {
  return (
    <div className="space-y-10">
      <section className="relative flex flex-col-reverse overflow-x-clip items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
        <CartaNautica />
        <div className="relative max-w-xl text-center sm:text-left">
          <h1 className="text-t1 font-extrabold text-texto">
            Para onde ir no <span className="text-azul-texto">SUS</span>?
          </h1>
          <p className="mt-3 text-lg text-texto-sec">
            Descubra qual tipo de unidade procurar e onde ela fica, em qualquer um dos 92 municípios do estado do Rio de Janeiro.
          </p>
        </div>
        <Norte estado="parado" tamanho={168} className="relative" />
      </section>

      <section aria-labelledby="titulo-caminhos">
        <h2 id="titulo-caminhos" className="sr-only">
          O que você vai poder fazer
        </h2>
        <ul className="grid gap-4 sm:grid-cols-3">
          {CAMINHOS.map((c) => (
            <li key={c.titulo}>
              <Cartao className="h-full">
                <span className="inline-block rounded-pilula bg-aviso-fundo px-2.5 py-0.5 text-xs font-semibold text-aviso-texto">Em breve</span>
                <h3 className="mt-3 text-lg font-bold">{c.titulo}</h3>
                <p className="mt-1 text-texto-sec">{c.texto}</p>
              </Cartao>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titulo-tipos">
        <h2 id="titulo-tipos" className="text-t3 font-bold">
          Tipos de unidade no mapa
        </h2>
        <p className="mt-1 text-texto-sec">Cada tipo tem uma forma própria, para diferenciar mesmo sem enxergar cores.</p>
        <ul className="mt-4 flex flex-wrap gap-3">
          {ORDEM_CATEGORIAS.map((c) => (
            <li key={c} className="inline-flex min-h-11 items-center gap-2 rounded-pilula border border-borda bg-superficie px-4 text-sm font-medium">
              <IconeCategoria categoria={c} />
              {CATEGORIAS[c].nomeCurto}
              <span className="text-texto-sec">({CATEGORIAS[c].formaNome})</span>
            </li>
          ))}
        </ul>
      </section>

      <FaixaUrgencia />

      <p className="text-sm text-texto-sec">
        Projeto em construção.{' '}
        <Link href="/design" className="font-medium">
          Ver o design system
        </Link>
      </p>
    </div>
  );
}
