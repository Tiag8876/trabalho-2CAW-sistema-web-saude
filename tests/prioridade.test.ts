// Testa a ordem das listas: do bairro primeiro; dentro do grupo, UPA, clínica da família, hospital..., e depois a distância.
import { describe, expect, it } from 'vitest';
import { porPrioridade } from '../src/util/prioridade.js';

describe('prioridade da lista', () => {
  it('UPA antes de clínica da família, antes de hospital, antes de CAPS, mesmo mais longe', () => {
    const l = [
      { n: 'caps', cat: 'caps' as const, km: 0.2 },
      { n: 'hosp', cat: 'hospital' as const, km: 0.5 },
      { n: 'cf', cat: 'ubs' as const, km: 0.9 },
      { n: 'upa', cat: 'upa' as const, km: 2 },
    ].sort(porPrioridade);
    expect(l.map((x) => x.n)).toEqual(['upa', 'cf', 'hosp', 'caps']);
  });
  it('quem é do bairro vem antes; mesmo tipo, a mais perto primeiro', () => {
    const l = [
      { n: 'upa-fora', cat: 'upa' as const, km: 0.1, doBairro: false },
      { n: 'cf-longe', cat: 'ubs' as const, km: 3, doBairro: true },
      { n: 'cf-perto', cat: 'ubs' as const, km: 1, doBairro: true },
    ].sort(porPrioridade);
    expect(l.map((x) => x.n)).toEqual(['cf-perto', 'cf-longe', 'upa-fora']);
  });
  it('hospital: geral 24 h antes do geral e do especializado; sem SUS ambulatorial por último', () => {
    const l = [
      { n: 'dermato', cat: 'hospital' as const, km: 1.5, nivel: 1, sus: true },
      { n: 'psiq', cat: 'hospital' as const, km: 1, nivel: 2, sus: true },
      { n: 'militar', cat: 'hospital' as const, km: 4, nivel: 0, sus: false },
      { n: 'cardoso', cat: 'hospital' as const, km: 5.8, nivel: 0, sus: true },
    ].sort(porPrioridade);
    expect(l.map((x) => x.n)).toEqual(['cardoso', 'dermato', 'psiq', 'militar']);
  });
});
