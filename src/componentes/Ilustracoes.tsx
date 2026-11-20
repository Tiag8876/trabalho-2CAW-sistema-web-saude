// Ilustrações próprias das portas do SUS, em traço de tinta (como num guia impresso), sem cruz.
// Todas usam o mesmo traço de 2 px, cantos arredondados, um preenchimento suave e o filtro "#mao"
// (traço levemente irregular). São decorativas (aria-hidden): o texto do cartão diz o que representam.
import type { ReactNode } from 'react';

function Traco({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 96 96"
      width="88"
      height="88"
      fill="none"
      stroke="var(--c-texto)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      filter="url(#mao)"
      aria-hidden="true"
      className="ilustracao-viva"
    >
      {children}
    </svg>
  );
}

/** UBS: posto de bairro com um coração na fachada e uma árvore. */
export function IlustracaoUBS() {
  return (
    <Traco>
      <path d="M18 52 L46 30 L74 52" />
      <rect x="24" y="50" width="44" height="34" rx="2" fill="#E6F1EA" />
      <rect x="40" y="64" width="12" height="20" fill="#fff" />
      <path d="M42 44c-2-3-7-1-6 2 1 3 6 6 6 6s5-3 6-6c1-3-4-5-6-2Z" fill="#E8A33D" />
      <circle cx="82" cy="58" r="9" fill="#CFE6D7" />
      <path d="M82 66 V84 M14 84 H90" />
    </Traco>
  );
}

/** UPA: pronto atendimento com placa "24h" e a luz no teto. */
export function IlustracaoUPA() {
  return (
    <Traco>
      <rect x="18" y="40" width="60" height="44" rx="3" fill="#FBE7DD" />
      <path d="M18 52 H78" />
      <path d="M40 40 a8 8 0 0 1 16 0" fill="#E8A33D" />
      <path d="M48 22 V28 M34 28 l4 4 M62 28 l-4 4 M10 84 H86" />
      <text x="48" y="73" textAnchor="middle" fontFamily="var(--font-titulo)" fontWeight="700" fontSize="15" fill="var(--c-texto)" stroke="none">
        24h
      </text>
    </Traco>
  );
}

/** Hospital: prédio alto com janelas e a placa com a letra H. */
export function IlustracaoHospital() {
  return (
    <Traco>
      <rect x="30" y="24" width="36" height="60" rx="2" fill="#E3ECF5" />
      <rect x="14" y="48" width="16" height="36" fill="#F3EEE4" />
      <rect x="66" y="48" width="16" height="36" fill="#F3EEE4" />
      <rect x="40" y="30" width="16" height="12" rx="2" fill="#1F5F99" />
      <path d="M45 33 v6 M51 33 v6 M45 36 h6" stroke="#fff" />
      <path d="M36 52 h6 M46 52 h6 M56 52 h4 M36 62 h6 M46 62 h6 M56 62 h4 M8 84 H88" />
    </Traco>
  );
}

/** CAPS: um coração com um broto (cuidado em saúde mental). */
export function IlustracaoCAPS() {
  return (
    <Traco>
      <path d="M48 84c-16-10-26-19-26-29 0-7 5-12 11-12 6 0 10 4 15 10 5-6 9-10 15-10 6 0 11 5 11 12 0 10-10 19-26 29Z" fill="#ECE5F5" />
      <path d="M48 52 q2-12 12-16" />
      <path d="M60 36 q6-1 7 5 q-6 1-7-5Z" fill="#CFE6D7" />
    </Traco>
  );
}

/** Maternidade: berço com bebê e a lua. */
export function IlustracaoMaternidade() {
  return (
    <Traco>
      <path d="M18 52 h60 a30 22 0 0 1-60 0Z" fill="#F7E4EC" />
      <path d="M28 52 v12 M40 52 v18 M56 52 v18 M68 52 v12" />
      <circle cx="42" cy="46" r="7" fill="#FFF1E6" />
      <path d="M76 20 a10 10 0 1 0 8 15 a8 8 0 1 1 -8-15Z" fill="#E8A33D" />
    </Traco>
  );
}
