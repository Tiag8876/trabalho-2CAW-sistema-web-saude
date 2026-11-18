// Testes das regras de limpeza e classificação usadas na carga do CNES.
import { describe, it, expect } from 'vitest';
import {
  nomeBusca,
  nomeProprio,
  categoriaDoTipo,
  ehMaternidade,
  coordenada,
  ibge7para6,
  flag,
  naturezaPublica,
  textoOuNulo,
} from '../scripts/lib/normalizar.js';

describe('nomeBusca', () => {
  it('tira acento, pontuação e põe em minúsculas', () => {
    expect(nomeBusca('São Gonçalo')).toBe('sao goncalo');
    expect(nomeBusca('  Nova   Iguaçu ')).toBe('nova iguacu');
    expect(nomeBusca('CMS JOÃO-BARROS')).toBe('cms joao barros');
  });
  it('remove o caractere de substituição de bytes inválidos', () => {
    expect(nomeBusca('POSTO�CENTRAL')).toBe('postocentral');
  });
});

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
