// Testa a regra que decide quais unidades aparecem primeiro na lista de um bairro.
import { describe, expect, it } from 'vitest';
import { mesmoBairro } from '../src/util/bairro.js';

describe('unidade é do bairro escolhido?', () => {
  it('igual ou com o nome cortado/juntado pelo CNES', () => {
    expect(mesmoBairro('taquara', 'taquara')).toBe(true);
    expect(mesmoBairro('taquara jacarepagu', 'taquara')).toBe(true);
    expect(mesmoBairro('taquara', 'taquara jacarepagu')).toBe(true);
  });
  it('não confunde bairro que só começa com as mesmas letras, nem vazio', () => {
    expect(mesmoBairro('taquaral', 'taquara')).toBe(false);
    expect(mesmoBairro('', 'taquara')).toBe(false);
    expect(mesmoBairro('centro', 'centro historico')).toBe(true);
  });
});
