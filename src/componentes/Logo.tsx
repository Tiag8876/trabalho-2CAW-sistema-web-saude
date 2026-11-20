// Logotipo próprio: rosa dos ventos de 8 pontas (azul e verde) com a agulha âmbar por cima.
// Desenhado em código: cada ponta é calculada a partir do ângulo, então dá para explicar a geometria.
// Não usa cruz nem nenhum elemento das marcas do SUS, do Ministério da Saúde ou do gov.br.

type Props = {
  tamanho?: number;
  /** Ângulo final da agulha em graus (0 = norte, 90 = leste, 180 = sul). */
  angulo?: number;
  /** Liga a animação de abertura (anel se desenha, pontas surgem, agulha gira e para). */
  animado?: boolean;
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

const PONTAS = [
  ...[0, 90, 180, 270].map((a) => ({ angulo: a, comprimento: 26, clara: '#1B6CA8', escura: '#0B3C5D' })),
  ...[45, 135, 225, 315].map((a) => ({ angulo: a, comprimento: 16, clara: '#5FD3A4', escura: '#1E7F5C' })),
];

export function Logo({ tamanho = 40, angulo = 20, animado = false, titulo = '', className = '' }: Props) {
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
      {/* Anel externo (é ele que "se desenha" na abertura). pathLength=1 facilita a animação do traço. */}
      <circle className="logo-anel" cx={CENTRO} cy={CENTRO} r="29.5" fill="none" stroke="#0B3C5D" strokeWidth="3" pathLength={1} />
      <circle cx={CENTRO} cy={CENTRO} r="27" fill="none" stroke="#1B6CA8" strokeWidth="0.75" opacity="0.5" />
      {PONTAS.map((p, i) => {
        const m = metades(p.angulo, p.comprimento);
        return (
          <g key={p.angulo} className="logo-ponta" style={{ animationDelay: `${0.15 + i * 0.04}s` }}>
            <polygon points={m.esquerda} fill={p.clara} />
            <polygon points={m.direita} fill={p.escura} />
          </g>
        );
      })}
      {/* Agulha âmbar: metade clara aponta, metade escura é o contrapeso. */}
      <g className="logo-agulha">
        <polygon points="32,9 35,32 29,32" fill="#F2A541" />
        <polygon points="32,55 35,32 29,32" fill="#C97F1C" opacity="0.55" />
        <circle cx={CENTRO} cy={CENTRO} r="3.2" fill="#FFFFFF" stroke="#0B3C5D" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
