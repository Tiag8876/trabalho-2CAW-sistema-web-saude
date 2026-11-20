// Cenário da tela inicial, todo desenhado em código (sem imagens): aurora de luz, estrelas, rosa dos ventos
// gigante girando devagar e uma paisagem de morros à beira-mar inspirada no litoral do Rio, com ondas.
// Tudo decorativo (aria-hidden) e parado para quem pede menos movimento.

// Posições fixas (não aleatórias), para o desenho ser sempre igual.
const ESTRELAS = [
  [6, 14, 1.2], [14, 32, 0.8], [22, 9, 1], [31, 22, 0.7], [38, 6, 1.3], [47, 18, 0.8], [55, 30, 1], [61, 8, 0.7],
  [69, 24, 1.1], [76, 12, 0.8], [83, 28, 1.2], [90, 6, 0.9], [95, 20, 0.7], [11, 44, 0.8], [44, 40, 0.7], [72, 42, 0.9],
];

export function CeuEstrelado() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      {ESTRELAS.map(([x, y, r], i) => (
        <circle key={i} className="estrela" cx={x} cy={y} r={r * 0.18} fill="#FFFFFF" style={{ animationDelay: `${(i % 7) * 0.6}s` }} />
      ))}
    </svg>
  );
}

export function Aurora() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="aurora absolute -left-[10%] top-[-20%] h-[60%] w-[60%] rounded-full bg-[#14A098] opacity-30 blur-[90px]" />
      <div className="aurora absolute right-[-15%] top-[5%] h-[55%] w-[55%] rounded-full bg-[#1B6CA8] opacity-40 blur-[100px]" style={{ animationDelay: '-7s' }} />
      <div className="aurora absolute bottom-[10%] left-[30%] h-[40%] w-[45%] rounded-full bg-[#F2A541] opacity-[0.12] blur-[110px]" style={{ animationDelay: '-14s' }} />
    </div>
  );
}

/** Rosa dos ventos gigante em traço fino, girando muito devagar (2 minutos por volta). */
export function RosaGigante({ className = '' }: { className?: string }) {
  const raios = Array.from({ length: 32 }, (_, i) => (i * 360) / 32);
  return (
    <svg viewBox="-200 -200 400 400" className={`pointer-events-none ${className}`} aria-hidden="true">
      <g className="rosa-girando" fill="none" stroke="#8FD0FF">
        <circle r="196" strokeOpacity="0.18" strokeDasharray="1 5" />
        <circle r="160" strokeOpacity="0.16" />
        <circle r="118" strokeOpacity="0.12" />
        <circle r="70" strokeOpacity="0.1" />
        {raios.map((a) => {
          const rad = (a * Math.PI) / 180;
          const longo = a % 90 === 0;
          return (
            <line
              key={a}
              x1={Math.sin(rad) * (longo ? 0 : 70)}
              y1={-Math.cos(rad) * (longo ? 0 : 70)}
              x2={Math.sin(rad) * 196}
              y2={-Math.cos(rad) * 196}
              strokeOpacity={longo ? 0.22 : 0.08}
            />
          );
        })}
        <polygon points="0,-180 10,0 0,180 -10,0" fill="#8FD0FF" fillOpacity="0.05" stroke="none" />
      </g>
    </svg>
  );
}

/** Litoral: morros em camadas (um deles lembra o perfil do Pão de Açúcar) e o mar com duas linhas de ondas. */
export function Litoral() {
  const onda = 'M0 18 Q25 8 50 18 T100 18 T150 18 T200 18 T250 18 T300 18 T350 18 T400 18 V40 H0 Z';
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0" aria-hidden="true">
      {/* Brilho do horizonte (fim de tarde): é ele que recorta os morros contra o céu. */}
      <div className="absolute inset-x-0 bottom-[60px] h-[260px] bg-[radial-gradient(60%_100%_at_70%_100%,rgba(242,165,65,0.35),transparent_70%),radial-gradient(50%_90%_at_20%_100%,rgba(20,160,152,0.35),transparent_70%)] sm:bottom-[90px]" />
      <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="relative block h-[190px] w-full sm:h-[290px]">
        <defs>
          <linearGradient id="morro-longe" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2A7BAE" />
            <stop offset="1" stopColor="#134E76" />
          </linearGradient>
          <linearGradient id="morro-perto" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0F4A72" />
            <stop offset="1" stopColor="#06233A" />
          </linearGradient>
          <linearGradient id="brilho-mar" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F2A541" stopOpacity="0" />
            <stop offset="0.5" stopColor="#F2A541" stopOpacity="0.35" />
            <stop offset="1" stopColor="#F2A541" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Morros ao fundo */}
        <path d="M0 170 C120 140 200 120 300 150 C380 172 430 120 520 96 C600 76 650 130 740 140 C860 150 900 90 1000 80 C1100 70 1160 130 1260 128 C1340 126 1400 110 1440 104 V260 H0 Z" fill="url(#morro-longe)" opacity="0.9" />
        <path d="M0 170 C120 140 200 120 300 150 C380 172 430 120 520 96 C600 76 650 130 740 140 C860 150 900 90 1000 80 C1100 70 1160 130 1260 128 C1340 126 1400 110 1440 104" fill="none" stroke="#8FD0FF" strokeOpacity="0.35" strokeWidth="1.5" />
        {/* Morros da frente: "pão de açúcar" à direita e a orla à esquerda */}
        <path d="M0 200 C90 186 160 170 230 182 C300 194 340 176 400 178 C470 180 520 196 600 196 C700 196 760 188 840 190 C900 192 930 150 960 112 C985 82 1010 74 1030 96 C1050 118 1060 160 1090 178 C1120 160 1140 138 1170 140 C1200 142 1215 170 1240 186 C1300 196 1380 192 1440 188 V260 H0 Z" fill="url(#morro-perto)" />
        <path d="M840 190 C900 192 930 150 960 112 C985 82 1010 74 1030 96 C1050 118 1060 160 1090 178 C1120 160 1140 138 1170 140 C1200 142 1215 170 1240 186" fill="none" stroke="#FFD27E" strokeOpacity="0.22" strokeWidth="1.5" />
        {/* Bondinho: o cabo entre os dois morros e a cabine */}
        <path d="M1030 96 Q1100 118 1170 140" fill="none" stroke="#8FD0FF" strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="1094" y="110" width="12" height="9" rx="2" fill="#F2A541" />
        {/* Luzinhas da cidade na orla */}
        {[120, 180, 260, 340, 420, 500, 580, 660, 740, 820, 1260, 1320, 1390].map((x, i) => (
          <circle key={x} cx={x} cy={196 + (i % 3) * 3} r="2" fill="#FFD27E" opacity="0.7" className="estrela" style={{ animationDelay: `${(i % 5) * 0.8}s` }} />
        ))}
        <rect x="0" y="214" width="1440" height="46" fill="#05223A" />
        <rect x="560" y="218" width="520" height="3" fill="url(#brilho-mar)" />
      </svg>
      {/* Duas faixas de ondas que deslizam em velocidades diferentes (o desenho repete, então o laço é contínuo). */}
      <div className="absolute inset-x-0 bottom-0 h-10 overflow-hidden">
        <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="ondas ondas--lentas absolute bottom-2 h-8 w-[200%]">
          <path d={onda} fill="#0B3C5D" opacity="0.7" />
        </svg>
        <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="ondas absolute -bottom-1 h-8 w-[200%]">
          <path d={onda} fill="var(--c-fundo)" />
        </svg>
      </div>
    </div>
  );
}
