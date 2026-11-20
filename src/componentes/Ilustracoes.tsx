// Ilustrações próprias das "portas" do SUS, desenhadas à mão em SVG (sem imagens de terceiros e sem cruz).
// Todas usam a mesma linguagem: formas arredondadas, um "chão" suave, degradês da paleta e um detalhe âmbar.
// São decorativas (aria-hidden): o texto do cartão ao lado já diz o que cada uma representa.

const TINTA = '#0B3C5D';

function Chao({ cor }: { cor: string }) {
  return <ellipse cx="80" cy="108" rx="62" ry="7" fill={cor} opacity="0.18" />;
}

function Moldura({ children, rotulo }: { children: React.ReactNode; rotulo: string }) {
  return (
    <svg viewBox="0 0 160 120" className="ilustracao-viva h-auto w-full" aria-hidden="true" data-ilustracao={rotulo}>
      {children}
    </svg>
  );
}

/** UBS: posto de bairro com toldo, coração na fachada e uma árvore ao lado. */
export function IlustracaoUBS() {
  return (
    <Moldura rotulo="ubs">
      <circle cx="80" cy="56" r="50" fill="#5FD3A4" opacity="0.18" />
      <Chao cor="#1E7F5C" />
      <circle cx="126" cy="62" r="16" fill="#2FB58A" />
      <circle cx="136" cy="72" r="12" fill="#1E9E76" />
      <rect x="128" y="76" width="5" height="30" rx="2" fill="#7A5230" />
      <rect x="36" y="48" width="82" height="58" rx="6" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" />
      <path d="M30 50 L77 24 L124 50 Z" fill="#1E7F5C" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 58 h66 v8 q-5.5 6 -11 0 q-5.5 6 -11 0 q-5.5 6 -11 0 q-5.5 6 -11 0 q-5.5 6 -11 0 q-5.5 6 -11 0 Z" fill="#5FD3A4" stroke={TINTA} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="66" y="78" width="22" height="28" rx="3" fill="#E3F3EC" stroke={TINTA} strokeWidth="3" />
      <rect x="46" y="76" width="14" height="12" rx="2" fill="#BFE3F7" stroke={TINTA} strokeWidth="2.5" />
      <rect x="94" y="76" width="14" height="12" rx="2" fill="#BFE3F7" stroke={TINTA} strokeWidth="2.5" />
      <path d="M77 40 c-3-4 -9-2 -8 3 c1 4 8 8 8 8 s7-4 8-8 c1-5 -5-7 -8-3 Z" fill="#F2A541" stroke={TINTA} strokeWidth="2" />
    </Moldura>
  );
}

/** UPA: prédio de pronto atendimento com placa "24h" e luz âmbar no teto. */
export function IlustracaoUPA() {
  return (
    <Moldura rotulo="upa">
      <circle cx="80" cy="56" r="50" fill="#FF7A59" opacity="0.16" />
      <Chao cor="#B93A0E" />
      <rect x="30" y="42" width="100" height="64" rx="8" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" />
      <rect x="30" y="42" width="100" height="16" rx="8" fill="#D9481A" stroke={TINTA} strokeWidth="3" />
      <path d="M70 42 a10 10 0 0 1 20 0" fill="#F2A541" stroke={TINTA} strokeWidth="3" />
      <path d="M62 30 l-5 -5 M98 30 l5 -5 M80 24 v-7" stroke="#F2A541" strokeWidth="3" strokeLinecap="round" />
      <rect x="58" y="64" width="44" height="18" rx="9" fill="#0B3C5D" />
      <text x="80" y="77.5" textAnchor="middle" fontFamily="var(--font-titulo)" fontWeight="800" fontSize="13" fill="#FFD27E">
        24h
      </text>
      <rect x="40" y="88" width="16" height="18" rx="2" fill="#FBEAE3" stroke={TINTA} strokeWidth="2.5" />
      <rect x="104" y="88" width="16" height="18" rx="2" fill="#FBEAE3" stroke={TINTA} strokeWidth="2.5" />
      <rect x="66" y="88" width="28" height="18" rx="2" fill="#BFE3F7" stroke={TINTA} strokeWidth="2.5" />
      <path d="M80 88 v18" stroke={TINTA} strokeWidth="2.5" />
    </Moldura>
  );
}

/** Hospital: prédio alto com muitas janelas e a placa azul com a letra H. */
export function IlustracaoHospital() {
  return (
    <Moldura rotulo="hospital">
      <circle cx="80" cy="56" r="50" fill="#4FA3DD" opacity="0.18" />
      <Chao cor="#1B6CA8" />
      <rect x="22" y="56" width="30" height="50" rx="4" fill="#E3EEF4" stroke={TINTA} strokeWidth="3" />
      <rect x="108" y="56" width="30" height="50" rx="4" fill="#E3EEF4" stroke={TINTA} strokeWidth="3" />
      <rect x="48" y="22" width="64" height="84" rx="6" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" />
      {[0, 1, 2].map((linha) =>
        [0, 1, 2].map((col) => (
          <rect key={`${linha}-${col}`} x={56 + col * 18} y={52 + linha * 14} width="12" height="8" rx="1.5" fill="#BFE3F7" stroke={TINTA} strokeWidth="2" />
        )),
      )}
      <rect x="66" y="28" width="28" height="20" rx="4" fill="#1B6CA8" stroke={TINTA} strokeWidth="2.5" />
      <path d="M74 32 v12 M86 32 v12 M74 38 h12" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <rect x="72" y="92" width="16" height="14" rx="2" fill="#4FA3DD" stroke={TINTA} strokeWidth="2.5" />
      <path d="M28 66 h18 M28 76 h18 M114 66 h18 M114 76 h18" stroke="#9CC3DB" strokeWidth="3" strokeLinecap="round" />
    </Moldura>
  );
}

/** CAPS: um coração com um broto nascendo e dois balões de conversa (cuidado e escuta). */
export function IlustracaoCAPS() {
  return (
    <Moldura rotulo="caps">
      <circle cx="80" cy="56" r="50" fill="#9B7FD1" opacity="0.2" />
      <Chao cor="#6B4FA0" />
      <path d="M30 36 h40 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-26 l-10 9 v-9 h-4 a8 8 0 0 1 -8 -8 v-14 a8 8 0 0 1 8 -8 Z" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M40 48 h26 M40 56 h16" stroke="#9B7FD1" strokeWidth="3" strokeLinecap="round" />
      <path d="M130 20 h-28 a7 7 0 0 0 -7 7 v10 a7 7 0 0 0 7 7 h18 l8 7 v-7 h2 a7 7 0 0 0 7 -7 v-10 a7 7 0 0 0 -7 -7 Z" fill="#E9E1F7" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="108" cy="32" r="2.5" fill={TINTA} />
      <circle cx="116" cy="32" r="2.5" fill={TINTA} />
      <circle cx="124" cy="32" r="2.5" fill={TINTA} />
      <path d="M96 104 c-22-14 -34-26 -34-38 c0-9 7-15 15-15 c6 0 10 3 12 7 c2-4 6-7 12-7 c8 0 15 6 15 15 c0 12 -12 24 -34 38 Z" transform="translate(-6 0)" fill="#8E6CCB" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M90 62 q2 -12 12 -16 M96 52 q-8 -4 -10 -10" fill="none" stroke="#2FB58A" strokeWidth="3" strokeLinecap="round" />
      <path d="M102 46 q6 -2 8 4 q-6 2 -8 -4 Z M86 42 q-6 -1 -6 -7 q6 1 6 7 Z" fill="#5FD3A4" stroke={TINTA} strokeWidth="2" />
    </Moldura>
  );
}

/** Maternidade: um berço com bebê enroladinho, a lua e estrelas. */
export function IlustracaoMaternidade() {
  return (
    <Moldura rotulo="maternidade">
      <circle cx="80" cy="56" r="50" fill="#F28CB8" opacity="0.2" />
      <Chao cor="#B03070" />
      <path d="M118 18 a14 14 0 1 0 12 22 a11 11 0 1 1 -12 -22 Z" fill="#F2A541" stroke={TINTA} strokeWidth="2.5" />
      <path d="M36 26 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z M58 14 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5 Z" fill="#FFD27E" />
      <path d="M34 62 h92 a0 0 0 0 1 0 0 a46 32 0 0 1 -92 0 Z" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 62 v18 M58 62 v26 M72 62 v29 M88 62 v29 M102 62 v26 M116 62 v18" stroke="#F4C3D8" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 62 h100" stroke={TINTA} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="80" cy="58" rx="24" ry="9" fill="#F7D6E5" stroke={TINTA} strokeWidth="2.5" />
      <circle cx="66" cy="54" r="9" fill="#FFE3D0" stroke={TINTA} strokeWidth="2.5" />
      <path d="M62 54 q2 2 4 0 M68 54 q2 2 4 0" stroke={TINTA} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M58 98 l-6 10 M102 98 l6 10" stroke={TINTA} strokeWidth="3" strokeLinecap="round" />
    </Moldura>
  );
}

/** Questionário: prancheta com itens marcados e uma pequena bússola. */
export function IlustracaoQuestionario() {
  return (
    <Moldura rotulo="questionario">
      <circle cx="80" cy="56" r="50" fill="#F2A541" opacity="0.2" />
      <Chao cor="#C97F1C" />
      <rect x="44" y="20" width="64" height="86" rx="8" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" />
      <rect x="62" y="14" width="28" height="12" rx="4" fill="#F2A541" stroke={TINTA} strokeWidth="2.5" />
      {[38, 56, 74].map((y, i) => (
        <g key={y}>
          <rect x="54" y={y} width="12" height="12" rx="3" fill={i < 2 ? '#5FD3A4' : '#FFFFFF'} stroke={TINTA} strokeWidth="2.5" />
          {i < 2 && <path d={`M57 ${y + 6} l3 3 l5 -6`} stroke={TINTA} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          <path d={`M72 ${y + 6} h${i === 1 ? 22 : 28}`} stroke="#9CC3DB" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="112" cy="88" r="17" fill="#FFFFFF" stroke={TINTA} strokeWidth="3" />
      <polygon points="112,74 115,88 109,88" fill="#F2A541" />
      <polygon points="112,102 115,88 109,88" fill="#C97F1C" opacity="0.5" />
      <circle cx="112" cy="88" r="2.5" fill={TINTA} />
    </Moldura>
  );
}
