// Depois de escolher bairro, CEP ou "perto de mim", a folha pergunta o que a pessoa procura antes de mostrar a lista.
// Cada opção mostra a distância da mais perto daquele tipo; "Ver tudo" mostra a lista completa por prioridade.
import { CATEGORIAS, type Categoria } from '../dominio/categorias';
import { IconeCategoria } from './IconeCategoria';
import { formatarDistancia } from '../util/distancia';

// Ordem = prioridade (UPA, clínica da família, hospital...). Textos dizem o que a unidade faz, sem orientar diagnóstico.
const OPCOES: { cat: Categoria; nome: string; dica: string }[] = [
  { cat: 'upa', nome: 'UPA', dica: 'Urgência 24 h' },
  { cat: 'ubs', nome: 'Clínica da família', dica: 'Dia a dia' },
  { cat: 'hospital', nome: 'Hospital', dica: 'Internação' },
  { cat: 'maternidade', nome: 'Maternidade', dica: 'Parto' },
  { cat: 'caps', nome: 'CAPS', dica: 'Saúde mental' },
  { cat: 'policlinica', nome: 'Policlínica', dica: 'Especialistas' },
];

type Props = {
  titulo: string;
  /** distância (km) até a unidade mais perto de cada tipo */
  maisPerto: Partial<Record<Categoria, number>>;
  aoEscolher: (c: Categoria | null) => void;
  aoLimpar: () => void;
};

export function EscolhaTipo({ titulo, maisPerto, aoEscolher, aoLimpar }: Props) {
  return (
    <section aria-labelledby="titulo-escolha" className="aparecer">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs italic text-coral">{titulo}</p>
          <h3 id="titulo-escolha" className="font-titulo text-base leading-tight baixa:text-[15px]">
            O que você procura?
          </h3>
        </div>
        <button type="button" onClick={aoLimpar} className="-mr-2 grid min-h-11 min-w-11 shrink-0 place-items-center text-lg text-texto-sec" aria-label="Limpar a busca">
          ×
        </button>
      </div>
      <ul className="mt-1.5 grid grid-cols-2 gap-1.5">
        {OPCOES.map((o) => {
          const km = maisPerto[o.cat];
          return (
            <li key={o.cat}>
              <button
                type="button"
                onClick={() => aoEscolher(o.cat)}
                className="flex min-h-11 w-full items-center gap-2 rounded-campo border-[1.5px] border-texto bg-superficie px-2 py-1 text-left shadow-[1px_2px_0_rgb(20_40_58/0.2)] transition-[scale] duration-150 active:scale-[0.97] baixa:py-0.5"
              >
                <IconeCategoria categoria={o.cat} tamanho={18} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[13.5px] font-bold">{o.nome}</span>
                  <span className="block truncate text-[11px] text-texto-sec">
                    {o.dica}
                    {km != null && <strong className="font-semibold text-texto"> · {formatarDistancia(km)}</strong>}
                  </span>
                </span>
                <span className="sr-only">{CATEGORIAS[o.cat].nome}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => aoEscolher(null)} className="mt-1 min-h-11 w-full text-sm font-bold text-azul-texto">
        Ver tudo, por prioridade
      </button>
    </section>
  );
}
