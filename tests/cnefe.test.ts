// Testa o casamento de uma unidade do CNES com o estabelecimento do CNEFE (IBGE): mesma rua, mesmo número, nome de saúde compatível.
import { describe, expect, it } from 'vitest';
import { casarCnefe, mesmaLocalidade, nomeCompativel, type EstabCnefe } from '../scripts/lib/cnefe.js';

const e = (nome: string, rua: string, num: number, lat = -22.9, lon = -43.3, localidade = 'CIDADE DE DEUS'): EstabCnefe => ({ mun: 3304557, cep: '22763011', localidade, rua: rua.toLowerCase(), num, lat, lon, nivel: 1, nome });
const upaCdd = { nome: 'SMS UPA 24h Cidade de Deus Ap 40', municipio: 'Rio de Janeiro', categoria: 'upa', logradouro: 'RUA EDGAR WERNECK', numero: 'S/N', bairro: 'CIDADES DE DEUS', cep: '22763010', lat: -22.957, lon: -43.359 };

describe('CNEFE (IBGE): pin no endereço exato', () => {
  it('UPA Cidade de Deus: acha a "UPA 24HS" da Rua Edgard Werneck (grafia diferente)', () => {
    expect(casarCnefe(upaCdd, [e('UPA 24HS', 'rua edgard werneck', 0, -22.94732, -43.36002)])).toMatchObject({ lat: -22.94732 });
  });
  it('mesmo número: aceita; vizinho particular ou laboratório no mesmo endereço: recusa', () => {
    const u = { ...upaCdd, nome: 'Nucleo de Saude Coletiva', categoria: 'ubs', logradouro: 'AV BRASIL', numero: '10' };
    expect(casarCnefe(u, [e('KAREN DIAS MEDICINA E SAUDE', 'avenida brasil', 10)])).toBeNull();
    expect(casarCnefe(u, [e('POSTO DE SAUDE', 'avenida brasil', 10)])).not.toBeNull();
    expect(nomeCompativel('LABORATORIO MUNICIPAL DE SAUDE', 'ubs', 'ESF Saquarema')).toBe(false);
  });
  it('CNES com número que não bate: não pula para outro estabelecimento da rua', () => {
    const u = { ...upaCdd, nome: 'Hospital Sao Francisco na Providencia de Deus', categoria: 'hospital', logradouro: 'RUA CONDE DE BONFIM', numero: '1033', bairro: 'TIJUCA' };
    expect(casarCnefe(u, [e('HOSPITAL MILITAR', 'rua conde de bonfim', 0, -22.9, -43.3, 'TIJUCA')])).toBeNull();
  });
  it('sem número: só se for o único compatível na rua e no mesmo lugar', () => {
    expect(casarCnefe(upaCdd, [e('UPA 24HS', 'rua edgard werneck', 0, -22.947, -43.36), e('PRONTO ATENDIMENTO', 'rua edgard werneck', 0, -22.95, -43.37)])).toBeNull();
    expect(mesmaLocalidade('COCOTA', 'COCOTA ILHA DO GOVER')).toBe(true);
  });
});
