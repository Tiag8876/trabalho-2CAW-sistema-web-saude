// Vitrine do design system: cores (com o contraste calculado na hora, no tema atual), tipografia, espaços,
// raios, componentes, mascote e animações. Serve para revisar a identidade visual e para a apresentação.
// É carregada sob demanda (lazy), então não pesa no carregamento da tela inicial.
import { useId, useState } from 'react';
import { useTemaAtual } from '../ganchos/useTemaAtual';
import { Logo } from '../componentes/Logo';
import { Norte, DESCRICAO_NORTE, type EstadoNorte } from '../componentes/Norte';
import { Botao } from '../componentes/Botao';
import { Chip } from '../componentes/Chip';
import { Cartao } from '../componentes/Cartao';
import { Carregando } from '../componentes/Carregando';
import { Esqueleto } from '../componentes/Esqueleto';
import { EstadoErro, EstadoVazio } from '../componentes/Estados';
import { FaixaUrgencia } from '../componentes/FaixaUrgencia';
import { AvisoOffline, AvisoTeste } from '../componentes/Avisos';
import { IconeCategoria } from '../componentes/IconeCategoria';
import { CATEGORIAS, ORDEM_CATEGORIAS } from '../dominio/categorias';
import { contraste } from '../util/contraste';

// Pares de cor usados de verdade na interface: [texto, fundo, uso].
const PARES: [string, string, string][] = [
  ['texto', 'fundo', 'Texto principal'],
  ['texto-sec', 'fundo', 'Texto secundário'],
  ['texto-sec', 'superficie-2', 'Texto secundário em área cinza'],
  ['azul-texto', 'superficie', 'Links e botões secundários'],
  ['sobre-azul', 'azul', 'Botão principal'],
  ['verde-texto', 'verde-claro', 'Destaque positivo'],
  ['urgencia-texto', 'urgencia-fundo', 'Título de urgência'],
  ['#FFFFFF', 'urgencia', 'Botão "Ligar 192"'],
  ['aviso-texto', 'aviso-fundo', 'Aviso de dados de teste'],
  ['#FFFFFF', 'marinho', 'Selo acadêmico'],
];

function lerCor(nome: string): string {
  if (nome.startsWith('#')) return nome;
  return getComputedStyle(document.documentElement).getPropertyValue(`--c-${nome}`).trim();
}

// Mostra sempre no formato de 6 dígitos (#FFFFFF), mesmo que o CSS compactado use #fff.
function hexLongo(hex: string): string {
  const h = hex.replace('#', '');
  return `#${(h.length === 3 ? h.split('').map((c) => c + c).join('') : h).toUpperCase()}`;
}

function Secao({ titulo, children, descricao }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  const id = useId(); // id único e sem espaços (aria-labelledby não aceita espaços no id)
  return (
    <section className="space-y-4" aria-labelledby={id}>
      <div>
        <h2 id={id} className="text-t2 font-bold">
          {titulo}
        </h2>
        {descricao && <p className="mt-1 max-w-prose text-texto-sec">{descricao}</p>}
      </div>
      {children}
    </section>
  );
}

function TabelaContraste({ tema }: { tema: string | undefined }) {
  return (
    // tabIndex e role permitem rolar a tabela pelo teclado no celular.
    <div className="overflow-x-auto rounded-cartao border border-borda" tabIndex={0} role="region" aria-label="Tabela de contraste das cores">
      <table className="w-full min-w-[520px] text-left text-sm">
        <caption className="sr-only">Contraste das combinações de cores no tema {tema}</caption>
        <thead className="bg-superficie-2">
          <tr>
            <th className="px-3 py-2">Exemplo</th>
            <th className="px-3 py-2">Uso</th>
            <th className="px-3 py-2">Cores</th>
            <th className="px-3 py-2">Contraste</th>
          </tr>
        </thead>
        <tbody>
          {PARES.map(([t, f, uso]) => {
            const ct = lerCor(t);
            const cf = lerCor(f);
            const r = contraste(ct, cf);
            return (
              <tr key={uso} className="border-t border-borda">
                <td className="px-3 py-2">
                  <span className="inline-block rounded-campo px-3 py-1 font-semibold" style={{ color: ct, background: cf }}>
                    Aa Bússola
                  </span>
                </td>
                <td className="px-3 py-2">{uso}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  {hexLongo(ct)} / {hexLongo(cf)}
                </td>
                <td className="px-3 py-2 font-semibold">
                  {r.toFixed(2)}:1 {r >= 4.5 ? '✓ AA' : '✗ abaixo de AA'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const CORES = ['fundo', 'superficie', 'superficie-2', 'borda', 'texto', 'texto-sec', 'marinho', 'azul', 'verde', 'agulha', 'urgencia'];
const ESTADOS: EstadoNorte[] = ['parado', 'acenando', 'pensando', 'feliz', 'preocupado', 'alerta'];
const QUANDO: Record<EstadoNorte, string> = {
  parado: 'No chat e nos cartões: respira e pisca devagar.',
  acenando: 'Na tela inicial: acena e segue o cursor com os olhos.',
  pensando: 'Durante o carregamento: a agulha gira.',
  feliz: 'Resultado encontrado: dá um pulinho.',
  preocupado: 'Erro ou nenhum resultado: a agulha cai.',
  alerta: 'Urgência: sempre junto do SAMU 192, apontando para o botão.',
};

export default function DesignSystem({ reverAbertura }: { reverAbertura: () => void }) {
  const [filtros, setFiltros] = useState({ sus: true, h24: false });
  // A página inteira se redesenha quando o tema muda, para os códigos das cores acompanharem.
  const tema = useTemaAtual();
  return (
    <div className="space-y-14">
      <header className="space-y-2">
        <h1 className="text-t1 font-extrabold">Design system</h1>
        <p className="max-w-prose text-lg text-texto-sec">
          Conceito: "carta náutica moderna". Fundo claro azulado, cartões limpos e um único acento quente, a agulha âmbar da bússola.
          Troque o modo escuro no topo para ver os dois temas.
        </p>
      </header>

      <Secao titulo="Logotipo" descricao="Rosa dos ventos de 8 pontas, desenhada em código. Sem cruz e sem elementos de marcas oficiais.">
        <div className="flex flex-wrap items-end gap-8">
          <Logo tamanho={128} titulo="Logotipo da Bússola SUS" />
          <Logo tamanho={64} titulo="Logotipo pequeno" />
          <Logo tamanho={32} titulo="Logotipo como ícone" />
          <Botao variante="secundario" onClick={reverAbertura}>
            Rever a abertura animada
          </Botao>
        </div>
      </Secao>

      <Secao titulo="Cores" descricao="Paleta própria inspirada no azul e no verde da saúde pública. O contraste abaixo é calculado agora, no tema atual.">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {CORES.map((c) => (
            <li key={c} className="overflow-hidden rounded-cartao border border-borda bg-superficie">
              <div className="h-14" style={{ background: `var(--c-${c})` }} />
              <p className="px-3 py-2 text-sm">
                <span className="font-semibold">{c}</span>
                <br />
                <span className="font-mono text-xs text-texto-sec">{hexLongo(lerCor(c))}</span>
              </p>
            </li>
          ))}
        </ul>
        <TabelaContraste tema={tema} />
      </Secao>

      <Secao titulo="Tipografia" descricao="Sora nos títulos, Inter no texto. Servidas pelo próprio site. Corpo mínimo de 16 px.">
        <Cartao className="space-y-2">
          <p className="font-titulo text-t1 font-extrabold">Título 1 · 36 px</p>
          <p className="font-titulo text-t2 font-bold">Título 2 · 28 px</p>
          <p className="font-titulo text-t3 font-bold">Título 3 · 22 px</p>
          <p className="text-lg">Destaque · 18 px: Encontre a unidade de saúde certa.</p>
          <p>Corpo · 16 px: A UBS é a porta de entrada do SUS para consultas e vacinas.</p>
          <p className="text-sm text-texto-sec">Apoio · 14 px: Fonte e data dos dados.</p>
        </Cartao>
      </Secao>

      <Secao titulo="Espaços e raios" descricao="Espaços de 4, 8, 12, 16, 24, 32 e 48 px. Raios de 8 px (campos), 14 px (cartões) e 999 px (pílulas). Alvo de toque mínimo de 44 px.">
        <div className="flex flex-wrap items-end gap-4">
          {[1, 2, 3, 4, 6, 8, 12].map((n) => (
            <div key={n} className="text-center text-xs text-texto-sec">
              <div className="bg-azul" style={{ width: n * 4, height: n * 4 }} />
              {n * 4}
            </div>
          ))}
          <div className="h-12 w-20 rounded-campo border-2 border-azul" title="8 px" />
          <div className="h-12 w-20 rounded-cartao border-2 border-azul" title="14 px" />
          <div className="h-12 w-20 rounded-pilula border-2 border-azul" title="999 px" />
        </div>
      </Secao>

      <Secao titulo="Botões e filtros" descricao="Microinteração: leve pressão ao clicar e leve elevação ao passar o mouse. Foco visível com anel de 3 px.">
        <div className="flex flex-wrap gap-3">
          <Botao>Buscar unidades</Botao>
          <Botao variante="secundario">Ver no mapa</Botao>
          <Botao variante="fantasma">Cancelar</Botao>
          <Botao variante="urgencia" href="tel:192">
            Ligar 192 (SAMU)
          </Botao>
          <Botao disabled>Desativado</Botao>
        </div>
        <div className="flex flex-wrap gap-3">
          <Chip marcado={filtros.sus} aoAlternar={() => setFiltros((f) => ({ ...f, sus: !f.sus }))}>
            Atende SUS
          </Chip>
          <Chip marcado={filtros.h24} aoAlternar={() => setFiltros((f) => ({ ...f, h24: !f.h24 }))}>
            Aberto 24 horas
          </Chip>
          {ORDEM_CATEGORIAS.slice(0, 3).map((c) => (
            <Chip key={c} marcado={false} aoAlternar={() => {}} icone={<IconeCategoria categoria={c} tamanho={18} />}>
              {CATEGORIAS[c].nomeCurto}
            </Chip>
          ))}
        </div>
      </Secao>

      <Secao titulo="Ícones e pins" descricao="Cada tipo de unidade tem cor E forma própria: dá para diferenciar sem enxergar cores. Os mesmos desenhos viram os pins do mapa.">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ORDEM_CATEGORIAS.map((c) => (
            <li key={c} className="flex items-center gap-3 rounded-cartao border border-borda bg-superficie p-3">
              <IconeCategoria categoria={c} tamanho={36} />
              <span>
                <span className="block font-semibold">{CATEGORIAS[c].nome}</span>
                <span className="text-sm text-texto-sec">Forma: {CATEGORIAS[c].formaNome}</span>
              </span>
            </li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Mascote: Norte" descricao="Uma bussolinha com a agulha âmbar como topete. Cada estado tem texto alternativo próprio.">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {ESTADOS.map((e) => (
            <li key={e} className="flex flex-col items-center gap-2 rounded-cartao border border-borda bg-superficie p-4 text-center">
              <Norte estado={e} tamanho={120} />
              <span className="font-semibold capitalize">{e}</span>
              <span className="text-sm text-texto-sec">{QUANDO[e]}</span>
              <span className="sr-only">Texto alternativo: {DESCRICAO_NORTE[e]}</span>
              {e === 'alerta' && (
                <a href="tel:192" className="font-bold text-urgencia-texto">
                  SAMU 192
                </a>
              )}
            </li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Carregando" descricao="A bússola procura o norte: a agulha vai e volta, cada vez menos, até parar. O texto diz o que está acontecendo.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Cartao>
            <Carregando />
          </Cartao>
          <Cartao>
            <Carregando comNorte texto="Carregando os municípios..." />
          </Cartao>
          <Cartao>
            <Esqueleto linhas={4} />
          </Cartao>
        </div>
      </Secao>

      <Secao titulo="Vazio e erro" descricao="Sempre com uma saída: um botão de ação e, nas próximas etapas, o caminho para o questionário.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Cartao>
            <EstadoVazio
              titulo="Nenhuma unidade encontrada"
              texto="Tente outro município ou tire algum filtro."
              acao={<Botao variante="secundario">Limpar filtros</Botao>}
            />
          </Cartao>
          <Cartao>
            <EstadoErro titulo="Não conseguimos carregar os dados" texto="Verifique sua conexão e tente de novo." acao={<Botao>Tentar de novo</Botao>} />
          </Cartao>
        </div>
      </Secao>

      <Secao titulo="Urgência e avisos">
        <FaixaUrgencia />
        <div className="space-y-2">
          <AvisoTeste />
          <AvisoOffline data="2026-11-18" />
        </div>
      </Secao>
    </div>
  );
}
