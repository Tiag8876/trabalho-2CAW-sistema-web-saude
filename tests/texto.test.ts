// Testes da regra única de busca (shared/texto.ts), usada pela carga, pela API e pelo front.
import { describe, it, expect } from 'vitest';
import { nomeBusca } from '../shared/texto.js';

describe('nomeBusca', () => {
  it('tira acento, pontuação e põe em minúsculas', () => {
    expect(nomeBusca('São Gonçalo')).toBe('sao goncalo');
    expect(nomeBusca('  Nova   Iguaçu ')).toBe('nova iguacu');
    expect(nomeBusca('CMS JOÃO-BARROS')).toBe('cms joao barros');
  });
  it('remove o caractere que substitui bytes inválidos do CSV', () => {
    expect(nomeBusca('POSTO�CENTRAL')).toBe('postocentral');
  });
  it('não deixa passar curingas do LIKE (% e _)', () => {
    expect(nomeBusca('100%_rio')).toBe('100 rio');
  });
  it('texto vazio continua vazio', () => {
    expect(nomeBusca('   ')).toBe('');
  });
});
