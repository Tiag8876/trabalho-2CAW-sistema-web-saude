// Testa as regras da localização do aparelho: fica com a leitura mais precisa e avisa quando ela é fraca.
import { describe, expect, it } from 'vitest';
import { melhorLeitura, precisaoFraca, textoPrecisao } from '../src/util/localizacao.js';

describe('localização do aparelho', () => {
  it('fica com a leitura de menor erro', () => {
    const rede = { lat: -22.9, lon: -43.2, precisaoM: 5000 };
    const gps = { lat: -22.95, lon: -43.37, precisaoM: 20 };
    expect(melhorLeitura(null, rede)).toBe(rede);
    expect(melhorLeitura(rede, gps)).toBe(gps);
    expect(melhorLeitura(gps, rede)).toBe(gps);
  });
  it('avisa acima de 300 m e escreve o erro de forma simples', () => {
    expect(precisaoFraca(50)).toBe(false);
    expect(precisaoFraca(5000)).toBe(true);
    expect(precisaoFraca(undefined)).toBe(false);
    expect(textoPrecisao(5200)).toBe('cerca de 5 km');
    expect(textoPrecisao(780)).toBe('cerca de 800 m');
  });
});
