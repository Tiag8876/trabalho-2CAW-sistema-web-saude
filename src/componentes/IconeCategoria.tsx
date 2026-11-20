// Ícone de cada categoria de unidade, que também será o pin do mapa. A forma muda por categoria
// (círculo, losango, quadrado, hexágono, gota, triângulo), então dá para diferenciar mesmo sem ver cores.
// O contorno branco destaca o ícone sobre qualquer fundo (mapa, tema claro ou escuro).
import { CATEGORIAS, type Categoria } from '../dominio/categorias';

const CAMINHOS: Record<string, string> = {
  circulo: 'M12 2.5a9.5 9.5 0 1 1 0 19a9.5 9.5 0 0 1 0-19Z',
  losango: 'M12 1.5 22.5 12 12 22.5 1.5 12Z',
  quadrado: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
  hexagono: 'M12 1.8 20.8 6.9v10.2L12 22.2 3.2 17.1V6.9Z',
  gota: 'M12 1.8c4.6 5.6 7.6 9.6 7.6 13.2a7.6 7.6 0 0 1-15.2 0C4.4 11.4 7.4 7.4 12 1.8Z',
  triangulo: 'M12 2.2 22.2 20.6H1.8Z',
};

type Props = { categoria: Categoria; tamanho?: number; rotulo?: boolean };

export function IconeCategoria({ categoria, tamanho = 24, rotulo = false }: Props) {
  const c = CATEGORIAS[categoria];
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      role={rotulo ? 'img' : undefined}
      aria-label={rotulo ? `${c.nomeCurto} (${c.formaNome})` : undefined}
      aria-hidden={rotulo ? undefined : true}
    >
      <path d={CAMINHOS[c.forma]} fill={c.cor} stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy={c.forma === 'triangulo' ? 14.5 : c.forma === 'gota' ? 14.5 : 12} r="2.6" fill="#FFFFFF" />
    </svg>
  );
}
