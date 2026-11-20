// As categorias de unidade que o app mostra. Cada uma tem nome, cor e FORMA própria:
// a forma (círculo, losango...) diferencia sem depender só da cor (acessibilidade para daltonismo).
export type Categoria = 'ubs' | 'upa' | 'hospital' | 'caps' | 'maternidade' | 'policlinica';
export type Forma = 'circulo' | 'losango' | 'quadrado' | 'hexagono' | 'gota' | 'triangulo';

export const CATEGORIAS: Record<Categoria, { nome: string; nomeCurto: string; cor: string; forma: Forma; formaNome: string }> = {
  ubs: { nome: 'Unidade Básica de Saúde', nomeCurto: 'UBS', cor: '#1E7F5C', forma: 'circulo', formaNome: 'círculo' },
  upa: { nome: 'Pronto atendimento (UPA)', nomeCurto: 'UPA', cor: '#B93A0E', forma: 'losango', formaNome: 'losango' },
  hospital: { nome: 'Hospital', nomeCurto: 'Hospital', cor: '#1B6CA8', forma: 'quadrado', formaNome: 'quadrado' },
  caps: { nome: 'Centro de Atenção Psicossocial', nomeCurto: 'CAPS', cor: '#6B4FA0', forma: 'hexagono', formaNome: 'hexágono' },
  maternidade: { nome: 'Maternidade', nomeCurto: 'Maternidade', cor: '#B03070', forma: 'gota', formaNome: 'gota' },
  policlinica: { nome: 'Policlínica', nomeCurto: 'Policlínica', cor: '#0B3C5D', forma: 'triangulo', formaNome: 'triângulo' },
};

export const ORDEM_CATEGORIAS: Categoria[] = ['ubs', 'upa', 'hospital', 'caps', 'maternidade', 'policlinica'];
