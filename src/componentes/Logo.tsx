// Logotipo próprio: rosa dos ventos de 8 pontas em traço de tinta, com a agulha âmbar.
// Desenhado em código: cada ponta é calculada a partir do ângulo. O filtro "#mao" (em Layout.tsx) deixa o
// traço levemente irregular, como desenho à mão. Não usa cruz nem elementos de marcas oficiais.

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

const C = 32;
function ponto(graus: number, raio: number): string {
  const r = (graus * Math.PI) / 180;
  return `${(C + raio * Math.sin(r)).toFixed(2)},${(C - raio * Math.cos(r)).toFixed(2)}`;
}
// Uma ponta da rosa: losango fino do centro até a ponta.
function ponta(graus: number, comprimento: number, largura: number): string {
  return `${ponto(graus, comprimento)} ${ponto(graus + 90, largura)} ${C},${C} ${ponto(graus - 90, largura)}`;
}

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
      <g fill="none" stroke="var(--c-texto)" strokeWidth="2.2" strokeLinejoin="round" filter="url(#mao)">
        <circle className="logo-anel" cx={C} cy={C} r="28.5" fill="var(--c-superficie)" pathLength={1} />
        <circle cx={C} cy={C} r="24" strokeWidth="0.8" strokeDasharray="1.5 3" />
        {[45, 135, 225, 315].map((a, i) => (
          <polygon key={a} className="logo-ponta" style={{ animationDelay: `${0.15 + i * 0.05}s` }} points={ponta(a, 15, 3.2)} fill="var(--c-verde-claro)" strokeWidth="1.6" />
        ))}
        {[0, 90, 180, 270].map((a, i) => (
          <polygon key={a} className="logo-ponta" style={{ animationDelay: `${0.35 + i * 0.05}s` }} points={ponta(a, 24, 4.4)} fill="var(--c-superficie-2)" />
        ))}
      </g>
      {/* Agulha âmbar por cima, apontando o rumo. */}
      <g className="logo-agulha" stroke="var(--c-texto)" strokeWidth="1.6" strokeLinejoin="round">
        <polygon points="32,9 35,32 29,32" fill="#E8A33D" />
        <circle cx={C} cy={C} r="2.8" fill="var(--c-superficie)" />
      </g>
    </svg>
  );
}
