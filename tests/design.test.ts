// Testes do design system sem navegador: contraste de TODOS os pares de cor usados, lidos direto do CSS
// nos dois temas (se alguém mudar uma cor e quebrar o nível AA, este teste falha), e formatação de datas.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { contraste } from '../src/util/contraste.js';
import { formatarData } from '../src/util/datas.js';

const css = readFileSync('src/index.css', 'utf8');
function tokens(seletor: string): Record<string, string> {
  const inicio = css.indexOf(seletor);
  const bloco = css.slice(inicio, css.indexOf('}', inicio));
  return Object.fromEntries([...bloco.matchAll(/--c-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}
// O tema escuro só redefine parte das cores; o resto é herdado do claro (igual ao navegador).
const claro = tokens(':root {');
const TEMAS = { claro, escuro: { ...claro, ...tokens("[data-tema='escuro'] {") } };

// [texto, fundo, mínimo]: 4,5 para texto (AA); 3 para o anel de foco (componente de interface).
const PARES: [string, string, number][] = [
  ['texto', 'fundo', 4.5], ['texto', 'superficie', 4.5], ['texto', 'superficie-2', 4.5],
  ['texto-sec', 'fundo', 4.5], ['texto-sec', 'superficie', 4.5], ['texto-sec', 'superficie-2', 4.5],
  ['azul-texto', 'fundo', 4.5], ['azul-texto', 'superficie', 4.5], ['azul-texto', 'superficie-2', 4.5],
  ['sobre-azul', 'azul', 4.5], ['verde-texto', 'superficie', 4.5], ['verde-texto', 'verde-claro', 4.5],
  ['urgencia-texto', 'urgencia-fundo', 4.5], ['urgencia-texto', 'superficie', 4.5], ['texto', 'urgencia-fundo', 4.5],
  ['sobre-escuro', 'urgencia', 4.5], ['aviso-texto', 'aviso-fundo', 4.5], ['sobre-escuro', 'marinho', 4.5],
  ['texto', 'aviso-fundo', 4.5], ['foco', 'fundo', 3], ['foco', 'superficie', 3],
  // Papel e tinta (v3): rótulos em itálico coral, texto sobre o papel escuro e sobre a terra do mapa.
  ['coral', 'fundo', 4.5], ['coral', 'superficie', 4.5], ['texto', 'mapa-terra', 4.5], ['texto-sec', 'mapa-terra', 4.5],
  ['fundo', 'texto', 4.5], ['urgencia-texto', 'fundo', 4.5],
];

describe('contraste das cores (WCAG AA)', () => {
  for (const [nome, t] of Object.entries(TEMAS)) {
    for (const [a, b, minimo] of PARES) {
      it(`${nome}: ${a} sobre ${b} >= ${minimo}`, () => {
        const ca = a.startsWith('#') ? a : t[a];
        const cb = b.startsWith('#') ? b : t[b];
        expect(ca, `cor ${a} existe`).toBeTruthy();
        expect(cb, `cor ${b} existe`).toBeTruthy();
        expect(contraste(ca, cb)).toBeGreaterThanOrEqual(minimo);
      });
    }
  }
  it('fórmula confere com valores conhecidos e aceita a forma curta #fff', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#fff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contraste('#1B6CA8', '#fff')).toBeCloseTo(5.59, 1);
  });
});

describe('formatarData', () => {
  it('data sem hora não muda de dia por causa do fuso', () => {
    expect(formatarData('2026-11-18')).toBe('18/11/2026');
  });
  it('data com hora é mostrada no fuso de Brasília', () => {
    expect(formatarData('2026-11-18T05:48:55.000Z')).toBe('18/11/2026');
    expect(formatarData('2026-11-19T02:00:00Z')).toBe('18/11/2026'); // 23h do dia 18 em Brasília
  });
  it('valor ausente ou inválido vira "data desconhecida"', () => {
    expect(formatarData(null)).toBe('data desconhecida');
    expect(formatarData('xyz')).toBe('data desconhecida');
  });
});
