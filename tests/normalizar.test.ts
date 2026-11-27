// Testes das regras de limpeza e classificação usadas na carga do CNES.
import { describe, it, expect } from 'vitest';
import {
  nomeProprio,
  categoriaDoTipo,
  ehMaternidade,
  coordenada,
  ibge7para6,
  flag,
  naturezaPublica,
  textoOuNulo,
} from '../scripts/lib/normalizar.js';

describe('nomeProprio', () => {
  it('capitaliza e mantém preposições e siglas', () => {
    expect(nomeProprio('CMS JOAO DA SILVA')).toBe('CMS Joao da Silva');
    expect(nomeProprio('UPA 24H DE NITEROI')).toBe('UPA 24h de Niteroi');
    expect(nomeProprio('CAPS II   CENTRO')).toBe('CAPS II Centro');
  });
});

describe('categoriaDoTipo', () => {
  it('mapeia os tipos de interesse', () => {
    expect(categoriaDoTipo('2')).toBe('ubs');
    expect(categoriaDoTipo('73')).toBe('upa');
    expect(categoriaDoTipo('5')).toBe('hospital');
    expect(categoriaDoTipo('70')).toBe('caps');
    expect(categoriaDoTipo('4')).toBe('policlinica');
  });
  it('descarta consultório isolado, clínica, SADT e farmácia', () => {
    for (const t of ['22', '36', '39', '43']) expect(categoriaDoTipo(t)).toBeNull();
  });
});

describe('ehMaternidade', () => {
  it('hospital com centro obstétrico é maternidade', () => {
    expect(ehMaternidade('5', true, 'HOSPITAL GERAL')).toBe(true);
  });
  it('hospital com MATERN no nome é maternidade', () => {
    expect(ehMaternidade('7', false, 'Maternidade Escola')).toBe(true);
  });
  it('UBS nunca é maternidade, mesmo com o nome', () => {
    expect(ehMaternidade('2', true, 'MATERNO INFANTIL')).toBe(false);
  });
  it('hospital sem centro obstétrico e sem o nome não é', () => {
    expect(ehMaternidade('5', false, 'HOSPITAL ESTADUAL')).toBe(false);
  });
});

describe('coordenada', () => {
  it('aceita ponto dentro do RJ', () => {
    expect(coordenada('-22.90', '-43.18')).toEqual({ lat: -22.9, lon: -43.18 });
  });
  it('rejeita vazio, zero e ponto fora do estado', () => {
    expect(coordenada('', '')).toBeNull();
    expect(coordenada('0', '0')).toBeNull();
    expect(coordenada('-23.55', '-46.63')).toBeNull(); // São Paulo
    expect(coordenada('abc', '-43')).toBeNull();
  });
});

describe('outras regras', () => {
  it('converte o código IBGE de 7 para 6 dígitos', () => {
    expect(ibge7para6(3304557)).toBe('330455');
  });
  it('lê os indicadores ST_* em vários formatos', () => {
    expect(flag('1.0')).toBe(true);
    expect(flag('1')).toBe(true);
    expect(flag('0.0')).toBe(false);
    expect(flag('')).toBe(false);
    expect(flag(undefined)).toBe(false);
  });
  it('natureza jurídica pública começa com 1', () => {
    expect(naturezaPublica('1244')).toBe(true);
    expect(naturezaPublica('2135')).toBe(false);
  });
  it('texto vazio vira null', () => {
    expect(textoOuNulo('   ')).toBeNull();
    expect(textoOuNulo(' Rua  A ')).toBe('Rua A');
  });
});

import { acessoRestrito, foraDoMapa } from '../scripts/lib/normalizar.js';
describe('unidades que não são porta do SUS para o cidadão', () => {
  it('acesso fechado: militares, polícia, bombeiros e presídios', () => {
    for (const n of ['Hospital Central do Exercito', 'Hospital Naval Marcilio Dias', 'Policlinica do Cbmerj', 'Hospital da Policia Militar de Niteroi', 'Seppen Cgsp RJ Sanatorio Penal', 'Presidio Carlos Tinoco da Fonseca', 'Hospital de Aeronáutica dos Afonsos', 'Hospital Geral do Rio de Janeiro'])
      expect(acessoRestrito(n)).toBe(true);
  });
  it('não pega unidade comum do SUS', () => {
    for (const n of ['Hospital Federal Cardoso Fontes', 'SMS CF Azaury Alencastro Junior Ap 40', 'Ses RJ UPA 24h Jacarepagua', 'Hospital Municipal Salgado Filho', 'CAPS AD Maise de Lima'])
      expect(acessoRestrito(n)).toBe(false);
    expect(foraDoMapa('Sala Lilas Arte Viva Mangaratiba')).toBe(true);
    expect(foraDoMapa('UPA Mangaratiba')).toBe(false);
    for (const n of ['Vigilancia em Saude', 'Subsecretaria de Atencao Basica', 'Nasf 2', 'Farmacia Judicial Municipal', 'Laboratorio de Anatomia Patologica Wafa Ltda']) expect(foraDoMapa(n)).toBe(true);
    for (const n of ['ESF Sede', 'Associacao Santo Antonio dos Pobres de Itaperuna', 'Centro de Saude de Duas Barras']) expect(foraDoMapa(n)).toBe(false);
  });
});
