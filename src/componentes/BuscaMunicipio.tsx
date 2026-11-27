// Campo de busca de município e bairro com autocompletar, no padrão "combobox" da WAI-ARIA:
// setas para cima/baixo navegam pelas sugestões, Enter escolhe, Esc fecha, e o leitor de tela é avisado
// de quantas sugestões há. A lista dos 92 municípios vem da /api uma vez só; o filtro roda no navegador.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { nomeBusca } from '../../shared/texto';
import { carregarMunicipios, type MunicipioLista } from '../dominio/municipios';
import { carregarBairros, type BairroLista } from '../dominio/bairros';

/** Bairro escolhido na busca, já com o nome do município para mostrar. */
export type BairroEscolhido = BairroLista & { municipio: string };
type Sugestao = { tipo: 'municipio'; m: MunicipioLista } | { tipo: 'bairro'; b: BairroEscolhido };

// Se a pessoa digitar um CEP (8 números), a busca chama aoBuscarCep em vez de sugerir municípios.
const E_CEP = /^\s*\d{5}-?\d{3}\s*$/;

type Props = { aoEscolher: (m: MunicipioLista) => void; aoEscolherBairro?: (b: BairroEscolhido) => void; aoBuscarCep?: (cep: string) => void; rotuloBotao?: string; /** Versão baixa, para ficar sobre o mapa no celular. */ compacta?: boolean };

export function BuscaMunicipio({ aoEscolher, aoEscolherBairro, aoBuscarCep, rotuloBotao = 'Explorar', compacta = false }: Props) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [lista, setLista] = useState<MunicipioLista[] | null>(null);
  const [bairros, setBairros] = useState<BairroLista[] | null>(null);
  const [erro, setErro] = useState(false);
  const [aberta, setAberta] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const campo = useRef<HTMLInputElement>(null);

  // Só busca a lista quando a pessoa chega no campo (não pesa no carregamento da página).
  const preparar = () => {
    if (lista) return;
    setErro(false); // se falhou antes, tenta de novo
    carregarMunicipios().then(setLista, () => setErro(true));
    // Os bairros são um extra: se a lista deles falhar, a busca por município continua valendo.
    if (aoEscolherBairro) carregarBairros().then(setBairros, () => setBairros([]));
  };

  const sugestoes = useMemo<Sugestao[]>(() => {
    if (!lista || /\d/.test(texto)) return []; // números = CEP: não sugere nada
    const q = nomeBusca(texto);
    const comeca = (nome: string) => Number(nomeBusca(nome).startsWith(q));
    if (!q) return lista.slice(0, 6).map((m) => ({ tipo: 'municipio', m }));
    const municipios: Sugestao[] = lista
      .filter((m) => nomeBusca(m.nome).includes(q))
      .sort((a, b) => comeca(b.nome) - comeca(a.nome))
      .slice(0, 4)
      .map((m) => ({ tipo: 'municipio', m }));
    // Bairros só a partir de 3 letras; primeiro os que começam com o texto e têm mais unidades.
    const nomeDe = new Map(lista.map((m) => [m.id, m.nome]));
    const dosBairros: Sugestao[] =
      q.length < 3 || !bairros
        ? []
        : bairros
            .filter((b) => nomeBusca(b.nome).includes(q) && nomeDe.has(b.municipio_id))
            .sort((a, b) => comeca(b.nome) - comeca(a.nome) || b.unidades - a.unidades)
            .slice(0, 8 - municipios.length)
            .map((b) => ({ tipo: 'bairro', b: { ...b, municipio: nomeDe.get(b.municipio_id)! } }));
    return [...municipios, ...dosBairros];
  }, [lista, bairros, texto]);

  useEffect(() => setAtivo(0), [texto]);

  const escolher = (x: Sugestao) => {
    setAberta(false);
    // Tira o foco do campo: no celular o teclado fecha e o mapa com o resultado aparece inteiro.
    campo.current?.blur();
    if (x.tipo === 'municipio') {
      setTexto(x.m.nome);
      aoEscolher(x.m);
    } else {
      setTexto(`${x.b.nome}, ${x.b.municipio}`);
      aoEscolherBairro?.(x.b);
    }
  };

  const aoTeclar = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAberta(true);
      setAtivo((a) => Math.max(0, Math.min(a + 1, sugestoes.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAtivo((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (aberta && sugestoes[ativo]) {
        e.preventDefault();
        escolher(sugestoes[ativo]);
      }
    } else if (e.key === 'Escape') {
      setAberta(false);
    }
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (aoBuscarCep && E_CEP.test(texto)) {
      setAberta(false);
      campo.current?.blur();
      aoBuscarCep(texto.replace(/\D/g, ''));
      return;
    }
    // Campo vazio: não escolhe nada sozinho, só abre a lista para a pessoa escolher.
    if (nomeBusca(texto) && sugestoes[0]) escolher(sugestoes[ativo] ?? sugestoes[0]);
    else {
      campo.current?.focus();
      setAberta(true);
    }
  };

  const mostrarLista = aberta && sugestoes.length > 0;

  return (
    <form role="search" onSubmit={enviar} className="relative w-full">
      <label htmlFor={`${id}-campo`} className={compacta ? 'sr-only' : 'mb-2 block text-sm font-semibold text-texto'}>
        Seu município, bairro ou CEP
      </label>
      {/* O anel de foco fica no contorno inteiro do campo (o input em si não tem contorno próprio). */}
      <div className={`impresso flex items-center gap-2 rounded-cartao ${compacta ? 'p-1 pl-3' : 'p-1.5 pl-4'} focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-foco`}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" className="shrink-0 text-texto-sec" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={campo}
          id={`${id}-campo`}
          type="text"
          role="combobox"
          aria-expanded={mostrarLista}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={mostrarLista ? `${id}-op-${ativo}` : undefined}
          autoComplete="off"
          placeholder={compacta ? 'Município, bairro ou CEP' : 'Ex.: Niterói, Taquara ou 24358-080'}
          value={texto}
          onFocus={() => {
            preparar();
            setAberta(true);
          }}
          onBlur={() => window.setTimeout(() => setAberta(false), 120)}
          onChange={(e) => {
            setTexto(e.target.value);
            setAberta(true);
          }}
          onKeyDown={aoTeclar}
          className={`w-0 min-w-0 flex-1 bg-transparent text-texto placeholder:text-texto-sec focus:outline-none ${compacta ? 'min-h-9 text-base' : 'min-h-12 text-lg'}`}
        />
        <button
          type="submit"
          className={`inline-flex shrink-0 items-center gap-2 rounded-campo bg-texto font-bold text-fundo transition-[scale] duration-150 active:scale-[0.97] ${compacta ? 'min-h-9 min-w-10 justify-center px-2.5' : 'min-h-12 px-5'}`}
        >
          <span className={compacta ? 'sr-only' : undefined}>{rotuloBotao}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <ul
        id={`${id}-lista`}
        role="listbox"
        aria-label="Municípios e bairros sugeridos"
        hidden={!mostrarLista}
        className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-cartao border border-borda bg-superficie py-2 text-texto shadow-elevada"
      >
        {sugestoes.map((x, i) => (
          <li
            key={x.tipo === 'municipio' ? `m${x.m.id}` : `b${x.b.municipio_id}-${x.b.nome}`}
            id={`${id}-op-${i}`}
            role="option"
            aria-selected={i === ativo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => escolher(x)}
            onMouseEnter={() => setAtivo(i)}
            className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 ${i === ativo ? 'bg-superficie-2' : ''}`}
          >
            {x.tipo === 'municipio' ? (
              <>
                <span className="font-semibold">{x.m.nome}</span>
                <span className="shrink-0 text-sm text-texto-sec">{x.m.populacao != null ? `${new Intl.NumberFormat('pt-BR').format(x.m.populacao)} hab.` : 'município'}</span>
              </>
            ) : (
              <>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{x.b.nome}</span>
                  <span className="block truncate text-xs text-texto-sec">bairro de {x.b.municipio}</span>
                </span>
                <span className="shrink-0 text-sm text-texto-sec">{x.b.unidades} {x.b.unidades === 1 ? 'unidade' : 'unidades'}</span>
              </>
            )}
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {aberta && lista ? `${sugestoes.length} sugestões de município ou bairro` : ''}
      </p>
      {erro && (
        <p className="mt-2 text-sm text-urgencia-texto" role="alert">
          Não conseguimos carregar a lista de municípios agora. Tente de novo em instantes.
        </p>
      )}
    </form>
  );
}
