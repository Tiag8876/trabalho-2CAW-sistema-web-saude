// Testes do cálculo de distância (haversine) e da forma de mostrar a distância.
import { describe, it, expect } from 'vitest';
import { distanciaKm, formatarDistancia } from '../src/util/distancia.js';

describe('distanciaKm', () => {
  it('mesmo ponto = 0', () => {
    expect(distanciaKm(-22.9, -43.2, -22.9, -43.2)).toBe(0);
  });
  it('Centro do Rio até o Centro de Niterói dá cerca de 5 km', () => {
    const d = distanciaKm(-22.9035, -43.1766, -22.8945, -43.1240);
    expect(d).toBeGreaterThan(5);
    expect(d).toBeLessThan(6);
  });
  it('Rio até Campos dos Goytacazes dá cerca de 230 km em linha reta', () => {
    const d = distanciaKm(-22.9035, -43.1766, -21.7523, -41.3304);
    expect(d).toBeGreaterThan(220);
    expect(d).toBeLessThan(240);
  });
});

describe('formatarDistancia', () => {
  it('metros abaixo de 1 km, uma casa até 10 km, inteiro depois', () => {
    expect(formatarDistancia(0.004)).toBe('10 m');
    expect(formatarDistancia(0.846)).toBe('850 m');
    expect(formatarDistancia(1.23)).toBe('1,2 km');
    expect(formatarDistancia(23.4)).toBe('23 km');
  });
});
