// Mascote "Norte": uma bussolinha redonda com rosto e a agulha âmbar como topete.
// Um único SVG com peças nomeadas (corpo, agulha, olhos, boca, braços); cada estado troca algumas peças
// e liga uma animação em CSS (src/index.css). Quem pede menos movimento no sistema vê tudo parado.

export type EstadoNorte = 'parado' | 'pensando' | 'feliz' | 'preocupado' | 'alerta';

/** Texto alternativo de cada estado (o que um leitor de tela vai dizer). */
export const DESCRICAO_NORTE: Record<EstadoNorte, string> = {
  parado: 'Norte, o mascote da Bússola SUS: uma bússola sorridente',
  pensando: 'Norte pensando, com a agulha girando enquanto procura',
  feliz: 'Norte feliz, de braços para cima: encontramos resultados',
  preocupado: 'Norte preocupado, com a agulha caída',
  alerta: 'Norte em alerta, apontando para o número do SAMU 192',
};

type Props = {
  estado?: EstadoNorte;
  /** Altura em pixels (a largura acompanha a proporção). */
  tamanho?: number;
  /** Decorativo: quando o texto ao lado já diz tudo, o leitor de tela pula o desenho. */
  decorativo?: boolean;
  className?: string;
};

const TINTA = '#0B3C5D';
const traco = { stroke: TINTA, strokeWidth: 5, strokeLinecap: 'round' as const, fill: 'none' };
// Braços e sombra ficam FORA do corpo branco: usam uma cor que acompanha o tema (marinho no claro,
// azul-claro no escuro), senão sumiriam sobre o fundo escuro.
const tracoExterno = { ...traco, stroke: 'var(--c-norte-traco, #0B3C5D)' };

// Braços: saem de trás do corpo. Cada estado tem uma pose.
function Bracos({ estado }: { estado: EstadoNorte }) {
  switch (estado) {
    case 'feliz':
      return (
        <>
          <path d="M24 80 Q10 70 13 56" {...tracoExterno} />
          <path d="M96 80 Q110 70 107 56" {...tracoExterno} />
        </>
      );
    case 'pensando':
      return (
        <>
          <path d="M22 98 Q13 106 17 114" {...tracoExterno} />
          <path d="M98 100 Q100 118 80 116" {...tracoExterno} />
        </>
      );
    case 'preocupado':
      return (
        <>
          <path d="M22 98 Q24 116 42 116" {...tracoExterno} />
          <path d="M98 98 Q96 116 78 116" {...tracoExterno} />
        </>
      );
    case 'alerta':
      return (
        <>
          <path d="M22 98 Q13 106 17 114" {...tracoExterno} />
          <path className="norte-braco-aponta" d="M98 88 L115 80" {...tracoExterno} />
        </>
      );
    default:
      return (
        <>
          <path d="M22 98 Q13 106 17 114" {...tracoExterno} />
          <path d="M98 98 Q107 106 103 114" {...tracoExterno} />
        </>
      );
  }
}

function Olhos({ estado }: { estado: EstadoNorte }) {
  if (estado === 'feliz') {
    // Olhos fechados de alegria (^ ^): não piscam.
    return (
      <g>
        <path d="M39 84 Q46 75 53 84" {...traco} strokeWidth={4.5} />
        <path d="M67 84 Q74 75 81 84" {...traco} strokeWidth={4.5} />
      </g>
    );
  }
  const grande = estado === 'alerta';
  const dy = estado === 'pensando' ? -4 : 0; // pensando: olha para cima
  const dx = estado === 'pensando' ? 2 : 0;
  return (
    <g className="norte-olhos">
      <ellipse cx={46 + dx} cy={82 + dy} rx={grande ? 6 : 5} ry={grande ? 8 : 6.5} fill={TINTA} />
      <ellipse cx={74 + dx} cy={82 + dy} rx={grande ? 6 : 5} ry={grande ? 8 : 6.5} fill={TINTA} />
      <circle cx={48 + dx} cy={79 + dy} r="1.8" fill="#FFFFFF" />
      <circle cx={76 + dx} cy={79 + dy} r="1.8" fill="#FFFFFF" />
    </g>
  );
}

function Sobrancelhas({ estado }: { estado: EstadoNorte }) {
  if (estado === 'preocupado') {
    return (
      <>
        <path d="M37 72 L51 67" {...traco} strokeWidth={3.5} />
        <path d="M83 72 L69 67" {...traco} strokeWidth={3.5} />
      </>
    );
  }
  if (estado === 'alerta') {
    return (
      <>
        <path d="M38 67 L53 65" {...traco} strokeWidth={3.5} />
        <path d="M82 67 L67 65" {...traco} strokeWidth={3.5} />
      </>
    );
  }
  return null;
}

function Boca({ estado }: { estado: EstadoNorte }) {
  switch (estado) {
    case 'feliz':
      return (
        <g>
          <path d="M45 98 Q60 118 75 98 Z" fill={TINTA} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="60" cy="108" rx="6" ry="3.5" fill="#E8836B" />
        </g>
      );
    case 'pensando':
      return <path d="M54 104 L67 101" {...traco} strokeWidth={3.5} />;
    case 'preocupado':
      return <path d="M50 107 Q60 99 70 107" {...traco} strokeWidth={3.5} />;
    case 'alerta':
      return <ellipse cx="60" cy="105" rx="5" ry="6" fill={TINTA} />;
    default:
      return <path d="M50 100 Q60 109 70 100" {...traco} strokeWidth={3.5} />;
  }
}

export function Norte({ estado = 'parado', tamanho = 140, decorativo = false, className = '' }: Props) {
  return (
    <svg
      viewBox="0 0 120 140"
      height={tamanho}
      width={(tamanho * 120) / 140}
      className={`norte norte--${estado} ${className}`}
      role={decorativo ? undefined : 'img'}
      aria-label={decorativo ? undefined : DESCRICAO_NORTE[estado]}
      aria-hidden={decorativo || undefined}
      data-estado={estado}
    >
      {/* Sombra no chão */}
      <ellipse cx="60" cy="134" rx="30" ry="4" fill="var(--c-norte-traco, #0B3C5D)" opacity="0.18" />
      <g className="norte-pulo">
        <g className="norte-corpo">
          <Bracos estado={estado} />
          {/* Agulha (topete): fica atrás do corpo, que esconde a base. Gira no estado "pensando". */}
          <g className="norte-agulha">
            <polygon points="60,5 67.5,44 52.5,44" fill="#F2A541" />
            <polygon points="60,5 60,44 67.5,44" fill="#C97F1C" opacity="0.55" />
            <circle cx="60" cy="6" r="3.5" fill="#F2A541" stroke={TINTA} strokeWidth="2" />
          </g>
          {/* Corpo: a caixa redonda da bússola, com aro marinho e marcas dos pontos cardeais. */}
          <circle cx="60" cy="84" r="42" fill="#FFFFFF" stroke={TINTA} strokeWidth="5" />
          <circle cx="60" cy="84" r="34" fill="#EAF2F5" />
          <path d="M60 47 V52 M60 116 V121 M23 84 H28 M92 84 H97" stroke="#1B6CA8" strokeWidth="2.5" strokeLinecap="round" />
          {/* Bochechas */}
          <circle cx="37" cy="96" r="6" fill="#F2A541" opacity="0.35" />
          <circle cx="83" cy="96" r="6" fill="#F2A541" opacity="0.35" />
          <Sobrancelhas estado={estado} />
          <Olhos estado={estado} />
          <Boca estado={estado} />
        </g>
      </g>
    </svg>
  );
}
