// Testa a regra que decide se o pin fica no ponto do CNES ou vai para o endereço, e o link "Como chegar".
import { describe, expect, it } from 'vitest';
import { citaBairro, decidir, mesmoEstabelecimento, mesmoTipoNaRua, palavrasProprias, dentroDaMalha, distanciaAteCaixa, type Malha } from '../scripts/lib/conferencia.js';
import { consultaLivre, consultaRua, semTipoDeVia, type Achado } from '../scripts/lib/geocode.js';
import { linkComoChegar } from '../src/util/rota.js';

const rua = (lat: number, lon: number, nome = 'Rua A, Centro, Cidade'): Achado => ({ lat, lon, caixa: [lat - 0.001, lat + 0.001, lon - 0.002, lon + 0.002], classe: 'highway', tipo: 'residential', nome });
const sempre = () => true;

describe('conferência da localização', () => {
  it('mantém o pin quando o ponto do CNES está perto da rua do endereço', () => {
    expect(decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.903, -43.2)], { bairro: null }, sempre).acao).toBe('manter');
  });
  it('move o pin quando o ponto do CNES está longe de todas as ruas achadas', () => {
    const d = decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.81, -43.19)], { bairro: 'CENTRO' }, sempre);
    expect(d).toMatchObject({ acao: 'mover', lat: -22.81, lon: -43.19 });
  });
  it('longe, mas o achado não cita o bairro do cadastro: não mexe (rua de mesmo nome em outro bairro)', () => {
    expect(decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.81, -43.19, 'Estrada de Botafogo, Botafogo, Cidade')], { bairro: 'COSTA BARROS' }, sempre).acao).toBe('duvidoso');
    expect(decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.81, -43.19)], { bairro: null }, sempre).acao).toBe('duvidoso');
  });
  it('basta um trecho da rua estar perto para manter (ruas compridas vêm em vários trechos)', () => {
    expect(decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.81, -43.19), rua(-22.901, -43.201)], { bairro: null }, sempre).acao).toBe('manter');
  });
  it('citar o bairro: trecho inteiro do nome, sem contar a rua nem o município; aceita bairro cortado do CNES', () => {
    expect(citaBairro(rua(0, 0, 'Estrada de Santo Antônio, Zona Rural, Sapucaia'), 'SANTO ANTONIO', 'Sapucaia')).toBe(false);
    expect(citaBairro(rua(0, 0, 'Rua A, Campos, Campos'), 'CAMPOS', 'Campos')).toBe(false);
    expect(citaBairro(rua(0, 0, 'Parque X, Cocotá, Rio'), 'COCOTA ILHA DO GOVER', 'Rio')).toBe(true);
    expect(citaBairro(rua(0, 0, 'Rua A, Morro Azul, Cidade'), 'MORRO DO COCO', 'Cidade')).toBe(false);
  });
  it('com o lugar do bairro conhecido, só move para endereço que fica nesse bairro (e escolhe o trecho mais perto dele)', () => {
    const bairro: Achado = { lat: -22.85, lon: -43.3, caixa: [-22.86, -22.84, -43.31, -43.29], classe: 'place', tipo: 'suburb', nome: 'Cocotá, Cidade' };
    const longe = rua(-22.6, -43.6, 'Rua A, Cocotá, Cidade');
    const perto = rua(-22.851, -43.3);
    expect(decidir({ lat: -22.5, lon: -43.0 }, [longe], { bairro: 'COCOTA', lugaresDoBairro: [bairro] }, sempre).acao).toBe('duvidoso');
    expect(decidir({ lat: -22.5, lon: -43.0 }, [longe, perto], { bairro: 'COCOTA', lugaresDoBairro: [bairro] }, sempre)).toMatchObject({ acao: 'mover', lat: -22.851 });
    // resultado que não é lugar (uma rua chamada como o bairro) não serve de prova: vale a regra do nome
    expect(decidir({ lat: -22.5, lon: -43.0 }, [longe], { bairro: 'COCOTA', lugaresDoBairro: [rua(-22.6, -43.6)] }, sempre).acao).toBe('mover');
  });
  it('estabelecimento achado pelo nome: precisa ser de saúde, ter o mesmo nome e ficar perto do endereço', () => {
    const upa: Achado = { lat: -22.8045, lon: -43.1802, caixa: [-22.805, -22.804, -43.181, -43.18], classe: 'amenity', tipo: 'hospital', nome: 'UPA 24h Ilha do Governador, Parque Poeta Manuel Bandeira, Cocotá' };
    const nome = 'Ses RJ UPA 24h Ilha do Governador';
    expect(palavrasProprias(nome)).toEqual(['ilha', 'governador']);
    expect(mesmoEstabelecimento(upa, nome)).toBe(true);
    expect(mesmoEstabelecimento({ ...upa, classe: 'highway', tipo: 'residential' }, nome)).toBe(false);
    expect(mesmoEstabelecimento(upa, 'UPA 24h Magalhaes Bastos')).toBe(false);
    expect(mesmoEstabelecimento(upa, 'UBS')).toBe(false); // nome só com palavras comuns não prova nada
    const ruaPerto = rua(-22.8046, -43.181);
    // perto da rua do endereço: o pin vai para o estabelecimento, mesmo que o CNES estivesse a menos de 1 km da rua
    expect(decidir({ lat: -22.8, lon: -43.181 }, [ruaPerto], { bairro: null, nome, locais: [upa] }, sempre)).toMatchObject({ acao: 'mover', origem: 'estabelecimento', lat: -22.8045 });
    // CNES já em cima do estabelecimento: mantém
    expect(decidir({ lat: -22.80455, lon: -43.18025 }, [ruaPerto], { bairro: null, nome, locais: [upa] }, sempre).acao).toBe('manter');
    // homônimo longe do endereço e sem bairro para confirmar: não vale, segue a regra do endereço
    expect(decidir({ lat: -22.9, lon: -43.3 }, [rua(-22.9, -43.3)], { bairro: null, nome, locais: [upa] }, sempre).acao).toBe('manter');
    // sem endereço achado, mas dentro do bairro do cadastro: vale
    const bairro: Achado = { lat: -22.805, lon: -43.18, caixa: [-22.81, -22.8, -43.19, -43.17], classe: 'place', tipo: 'suburb', nome: 'Cocotá' };
    expect(decidir({ lat: -22.9, lon: -43.3 }, [], { bairro: 'COCOTA', nome, locais: [upa], lugaresDoBairro: [bairro] }, sempre)).toMatchObject({ acao: 'mover', origem: 'estabelecimento' });
  });
  it('estabelecimento do mesmo tipo na rua do cadastro (no mapa só como "UPA"): pin vai para ele se estiver a mais de 50 m', () => {
    const upa: Achado = { lat: -22.92308, lon: -43.36913, caixa: [-22.9232, -22.923, -43.3693, -43.369], classe: 'amenity', tipo: 'hospital', nome: 'UPA, Rua André Rocha, Taquara, Rio de Janeiro' };
    const nome = 'Ses RJ UPA 24h Jacarepagua';
    expect(mesmoTipoNaRua(upa, 'upa', nome, 'ANDRE ROCHA')).toBe(true);
    expect(mesmoTipoNaRua(upa, 'caps', nome, 'ANDRE ROCHA')).toBe(false); // outro tipo
    expect(mesmoTipoNaRua(upa, 'upa', nome, 'RUA DO PRADO')).toBe(false); // outra rua
    expect(mesmoTipoNaRua({ ...upa, nome: 'UPA Cidade de Deus, Rua André Rocha, Taquara' }, 'upa', nome, 'ANDRE ROCHA')).toBe(false); // nome próprio diferente
    const ctx = { bairro: 'TAQUARA', nome, categoria: 'upa', logradouro: 'ANDRE ROCHA', locaisNaRua: [upa] };
    // CNES a ~830 m (em cima do BRT), dentro do 1 km da rua: mesmo assim o pin vai para o prédio
    expect(decidir({ lat: -22.92946, lon: -43.37342 }, [rua(-22.9322, -43.3757)], ctx, sempre)).toMatchObject({ acao: 'mover', origem: 'estabelecimento', lat: -22.92308 });
    // CNES a menos de 50 m do prédio: fica como está
    expect(decidir({ lat: -22.9233, lon: -43.3692 }, [], ctx, sempre).acao).toBe('manter');
  });
  it('ignora achado fora do município e não mexe quando não sobra nenhum', () => {
    expect(decidir({ lat: -22.9, lon: -43.2 }, [rua(-22.81, -43.19)], { bairro: null }, () => false).acao).toBe('sem_resposta');
    expect(decidir({ lat: -22.9, lon: -43.2 }, [], { bairro: null }, sempre).acao).toBe('sem_resposta');
  });
  it('unidade sem ponto no CNES ganha o ponto do endereço', () => {
    expect(decidir(null, [rua(-22.81, -43.19)], { bairro: null }, sempre)).toMatchObject({ acao: 'mover', distancia: null });
  });
  it('distância até a caixa é zero dentro dela', () => {
    expect(distanciaAteCaixa(-22.9, -43.2, rua(-22.9, -43.2))).toBe(0);
  });
  it('ponto dentro e fora do contorno, com buraco', () => {
    const malha: Malha = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] };
    expect(dentroDaMalha(malha, 2, 2)).toBe(true);
    expect(dentroDaMalha(malha, 5, 5)).toBe(false);
    expect(dentroDaMalha(malha, 12, 2)).toBe(false);
  });
  it('monta as consultas: número só quando é número, e sem o tipo da via na segunda tentativa', () => {
    expect(consultaRua('RUA X', '129', 'Niterói').parametros.street).toBe('129 RUA X');
    expect(consultaRua('RUA X', 'S/N', 'Niterói').parametros.street).toBe('RUA X');
    expect(semTipoDeVia('AV DOM HELDER CAMARA')).toBe('DOM HELDER CAMARA');
    expect(semTipoDeVia('ANDRE ROCHA')).toBe('ANDRE ROCHA');
    expect(consultaLivre('RUA MARQUES DO PARANA', 'Niterói').parametros.q).toBe('MARQUES DO PARANA, Niterói, RJ');
  });
});

describe('link "Como chegar"', () => {
  const u = { nome: 'UPA Teste', logradouro: 'RUA SIQUEIRA CAMPOS', numero: '129', bairro: 'COPACABANA', municipio: 'Rio de Janeiro', lat: -22.9, lon: -43.2 };
  it('usa o endereço escrito, não a coordenada', () => {
    const link = linkComoChegar(u)!;
    expect(decodeURIComponent(link)).toContain('destination=RUA SIQUEIRA CAMPOS, 129 - COPACABANA - Rio de Janeiro - RJ');
    expect(link).not.toContain('-22.9');
  });
  it('sem número ("S/N") não inventa número; sem rua usa o nome; sem nada, o ponto', () => {
    expect(decodeURIComponent(linkComoChegar({ ...u, numero: 'S/N' })!)).toContain('destination=RUA SIQUEIRA CAMPOS - COPACABANA');
    expect(decodeURIComponent(linkComoChegar({ ...u, logradouro: null })!)).toContain('destination=UPA Teste - Rio de Janeiro - RJ');
    expect(linkComoChegar({ ...u, logradouro: null, nome: '' })).toContain('destination=-22.9,-43.2');
  });
});
