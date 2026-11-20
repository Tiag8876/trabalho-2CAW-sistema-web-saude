// Logotipo próprio: rosa dos ventos de 8 pontas (azuis e verdes com degradê) com a agulha âmbar por cima.
// Desenhado em código: cada ponta é calculada a partir do ângulo, então dá para explicar a geometria.
// Não usa cruz nem nenhum elemento das marcas do SUS, do Ministério da Saúde ou do gov.br.
import { useId } from 'react';

type Props = {
  tamanho?: number;
  /** Ângulo final da agulha em graus (0 = norte, 90 = leste, 180 = sul). */
  angulo?: number;
  /** Liga a animação de abertura (anel se desenha, pontas surgem, agulha gira e para). */
  animado?: boolean;
  /** Versão para fundo escuro: anel claro. */
  sobreEscuro?: boolean;
  /** Texto para leitores de tela. Vazio = decorativo (quando o nome já aparece ao lado). */
  titulo?: string;
  className?: string;
};

const CENTRO = 32;

// Converte ângulo (0 = norte, sentido horário) e raio em coordenadas do SVG.
function ponto(anguloGraus: number, raio: number): string {
  const rad = (anguloGraus * Math.PI) / 180;
  return `${(CENTRO + raio * Math.sin(rad)).toFixed(2)},${(CENTRO - raio * Math.cos(rad)).toFixed(2)}`;
}

// Cada ponta é dividida em duas metades (clara e escura), como numa rosa dos ventos clássica.
function metades(angulo: number, comprimento: number) {
  const ponta = ponto(angulo, comprimento);
  const centro = `${CENTRO},${CENTRO}`;
  return {
    esquerda: `${ponta} ${centro} ${ponto(angulo - 45, 5.5)}`,
    direita: `${ponta} ${centro} ${ponto(angulo + 45, 5.5)}`,
  };
}

const CARDEAIS = [0, 90, 180, 270];
const COLATERAIS = [45, 135, 225, 315];

export function Logo({ tamanho = 40, angulo = 20, animado = false, sobreEscuro = false, titulo = '', className = '' }: Props) {
  // Ids únicos por logotipo: vários logos na mesma página não podem dividir o mesmo degradê.
  const id = useId().replace(/:/g, '');
  const g = (nome: string) => `${nome}-${id}`;
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 64 64"
      className={`${animado ? 'logo--animado' : ''} ${className}`}
      role={titulo ? 'img' : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo || undefined}
      style={{ ['--angulo-final' as string]: `${angulo}deg` }}
    >
      <defs>
        <linearGradient id={g('claro')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4FA3DD" />
          <stop offset="1" stopColor="#1B6CA8" />
        </linearGradient>
        <linearGradient id={g('escuro')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0E4C78" />
          <stop offset="1" stopColor="#072C46" />
        </linearGradient>
        <linearGradient id={g('menta')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8BE8C2" />
          <stop offset="1" stopColor="#2FB58A" />
        </linearGradient>
        <linearGradient id={g('agulha')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD27E" />
          <stop offset="1" stopColor="#F2A541" />
        </linearGradient>
        <radialGradient id={g('fundo')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={sobreEscuro ? '#123F5F' : '#FFFFFF'} />
          <stop offset="1" stopColor={sobreEscuro ? '#06233A' : '#E3EEF4'} />
        </radialGradient>
      </defs>
      <circle cx={CENTRO} cy={CENTRO} r="30" fill={`url(#${g('fundo')})`} />
      {/* Anel externo (é ele que "se desenha" na abertura). pathLength=1 facilita a animação do traço. */}
      <circle
        className="logo-anel"
        cx={CENTRO}
        cy={CENTRO}
        r="29.5"
        fill="none"
        stroke={sobreEscuro ? '#8FD0FF' : '#0B3C5D'}
        strokeWidth="2.5"
        pathLength={1}
      />
      {/* Marcas finas de grau, como num mostrador. */}
      <g stroke={sobreEscuro ? '#8FD0FF' : '#1B6CA8'} strokeWidth="0.8" opacity="0.55">
        {Array.from({ length: 24 }, (_, i) => i * 15).map((a) => {
          const [x1, y1] = ponto(a, 27.2).split(',');
          const [x2, y2] = ponto(a, a % 90 === 0 ? 24.2 : 25.6).split(',');
          return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </g>
      {[...COLATERAIS.map((a) => ({ a, c: 15.5, claro: g('menta'), escuro: '#1E7F5C' })), ...CARDEAIS.map((a) => ({ a, c: 23, claro: g('claro'), escuro: g('escuro') }))].map(
        (p, i) => {
          const m = metades(p.a, p.c);
          const corEscura = p.escuro.startsWith('#') ? p.escuro : `url(#${p.escuro})`;
          return (
            <g key={p.a} className="logo-ponta" style={{ animationDelay: `${0.15 + i * 0.04}s` }}>
              <polygon points={m.esquerda} fill={`url(#${p.claro})`} />
              <polygon points={m.direita} fill={corEscura} />
            </g>
          );
        },
      )}
      {/* Agulha âmbar: metade clara aponta, metade escura é o contrapeso. */}
      <g className="logo-agulha">
        <polygon points="32,8 35.2,32 28.8,32" fill={`url(#${g('agulha')})`} />
        <polygon points="32,8 32,32 35.2,32" fill="#C97F1C" opacity="0.35" />
        <polygon points="32,56 35.2,32 28.8,32" fill="#C97F1C" opacity="0.5" />
        <circle cx={CENTRO} cy={CENTRO} r="3.4" fill="#FFFFFF" stroke="#0B3C5D" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
