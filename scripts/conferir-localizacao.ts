// Confere se o ponto de cada unidade no CNES bate com o endereço escrito, usando o OpenStreetMap (Nominatim).
// Onde o ponto está longe do endereço, o pin vai para o endereço e a unidade fica marcada (localizacao_origem = 'endereco').
// Uso: npm run carga:conferir (depois da carga:cnes). Com "-- --simular" só mostra o que faria, sem gravar.
import './lib/env.js';
import { obterPool, fecharPool } from '../server/db.js';
import { decidir, dentroDaMalha, mesmoEstabelecimento, mesmoTipoNaRua, LIMITE_KM, type Malha } from './lib/conferencia.js';
import { BaseOverture } from './lib/overture.js';
import { BaseCnefe, casarCnefe, type Casamento } from './lib/cnefe.js';
import { distanciaKm } from '../src/util/distancia.js';
import { nomeProprio } from './lib/normalizar.js';
import { CacheGeocode, consultaBairro, consultaCep, consultaLivre, consultaNome, consultaTipoNaRua, consultaRua, type Achado } from './lib/geocode.js';

const simular = process.argv.includes('--simular');
const pool = obterPool();

// Rodar de novo começa do zero: devolve ao ponto do CNES tudo o que uma conferência anterior moveu.
if (!simular)
  await pool.query(
    `update unidades set lat = lat_cnes, lon = lon_cnes, tem_localizacao = lat_cnes is not null, localizacao_origem = 'cnes', lat_cnes = null, lon_cnes = null, rua_mapa = null, cep_mapa = null
     where localizacao_origem <> 'cnes' and is_teste = false`,
  );

type Unidade = { categoria: string; id: number; cnes: string; nome: string; logradouro: string | null; numero: string | null; bairro: string | null; cep: string | null; municipio: string; municipio_id: number; lat: number | null; lon: number | null; origem: string };
const { rows: unidades } = await pool.query<Unidade>(
  `select case when u.eh_maternidade then 'maternidade' else t.categoria end as categoria, u.id, u.cnes, u.nome, u.logradouro, u.numero, u.bairro, u.cep, m.nome as municipio, u.municipio_id, u.localizacao_origem as origem,
          coalesce(u.lat_cnes, u.lat) as lat, coalesce(u.lon_cnes, u.lon) as lon
   from unidades u join municipios m on m.id = u.municipio_id join tipos_unidade t on t.id = u.tipo_id where u.is_teste = false order by u.cnes`,
);
const malhas = new Map((await pool.query<{ municipio_id: number; geometria: Malha }>('select municipio_id, geometria from malhas_municipio')).rows.map((m) => [m.municipio_id, m.geometria]));

// 1) Perguntar ao Nominatim (só o que ainda não está no cache): rua com número; nome da via sem o tipo; CEP.
const cache = new CacheGeocode();
const overture = new BaseOverture();
const cnefe = new BaseCnefe();
console.log(`CNEFE (IBGE, Censo 2022): ${cnefe.total} estabelecimentos de saúde`);
let confirmadosCnefe = 0;
console.log(`Overture Maps: ${overture.total} estabelecimentos de saúde (release ${overture.release || 'ausente'})`);
async function achar(u: Unidade): Promise<Achado[]> {
  let achados: Achado[] = [];
  if (u.logradouro) {
    const rua = consultaRua(u.logradouro, u.numero, u.municipio);
    achados = await cache.buscar(rua.chave, rua.parametros);
    if (!achados.length) {
      const livre = consultaLivre(u.logradouro, u.municipio);
      achados = await cache.buscar(livre.chave, livre.parametros);
    }
  }
  if (!achados.length && u.cep?.length === 8) {
    const cep = consultaCep(u.cep);
    achados = await cache.buscar(cep.chave, cep.parametros);
  }
  return achados;
}

// 2) Decidir unidade por unidade.
const mover: { u: Unidade; lat: number; lon: number; distancia: number | null; origem: string; cnefe?: Casamento }[] = [];
let manter = 0;
let semResposta = 0;
let duvidoso = 0;
let i = 0;
for (const u of unidades) {
  const achados = await achar(u);
  if (++i % 200 === 0) console.log(`${i}/${unidades.length} unidades (${cache.consultas} consultas novas)`);
  const malha = malhas.get(u.municipio_id);
  const ponto = u.lat != null && u.lon != null ? { lat: u.lat, lon: u.lon } : null;
  // 1º) CNEFE do IBGE (fonte oficial, coordenada medida em campo no Censo 2022): mesma rua, mesmo número e nome de saúde compatível.
  const c = casarCnefe(u, cnefe.doMunicipio(u.municipio_id));
  if (c && (!malha || dentroDaMalha(malha, c.lat, c.lon))) {
    const dist = ponto ? distanciaKm(ponto.lat, ponto.lon, c.lat, c.lon) : null;
    // Já no lugar (até 50 m) também fica marcado como conferido pelo CNEFE, com o endereço oficial na ficha.
    if (dist != null && dist <= 0.05) confirmadosCnefe++;
    mover.push({ u, lat: c.lat, lon: c.lon, distancia: dist, origem: 'cnefe', cnefe: c });
    if (++i % 200 === 0) console.log(`${i}/${unidades.length} unidades`);
    continue;
  }
  const noMunicipio = (lat: number, lon: number) => (malha ? dentroDaMalha(malha, lat, lon) : false);
  // Overture: estabelecimentos perto do ponto do CNES e perto das ruas achadas (o ponto do CNES pode estar a km do lugar).
  const centros = [...(ponto ? [ponto] : []), ...achados.slice(0, 3)];
  const locaisOverture = [...new Set(centros.flatMap((c) => overture.perto(c.lat, c.lon, 3)))];
  const n = consultaNome(u.nome, u.municipio);
  const locais = await cache.buscar(n.chave, n.parametros);
  const r = u.logradouro ? consultaTipoNaRua(u.categoria, u.logradouro, u.municipio) : null;
  const locaisNaRua = r ? await cache.buscar(r.chave, r.parametros) : [];
  const contexto = { bairro: u.bairro, municipio: u.municipio, nome: u.nome, locais, categoria: u.categoria, logradouro: u.logradouro, numero: u.numero, locaisNaRua, locaisOverture };
  let d = decidir(ponto, achados, contexto, noMunicipio);
  // Antes de mexer (ou de desistir de um estabelecimento com o mesmo nome), pergunta onde fica o bairro do cadastro: prova independente.
  const temHomonimo = locaisOverture.some((l) => mesmoEstabelecimento(l, u.nome) || mesmoTipoNaRua(l, u.categoria, u.nome, u.logradouro)) || locais.some((l) => mesmoEstabelecimento(l, u.nome)) || locaisNaRua.some((l) => mesmoTipoNaRua(l, u.categoria, u.nome, u.logradouro));
  // Sem a prova do bairro, um estabelecimento longe do CNES não é aceito; por isso pergunta o bairro sempre que houver um homônimo.
  const precisaDoBairro = d.acao === 'duvidoso' || (d.acao === 'mover' && d.origem === 'endereco') || (temHomonimo && !(d.acao === 'manter' && d.distancia <= 0.05));
  if (u.bairro && precisaDoBairro) {
    const b = consultaBairro(u.bairro, u.municipio);
    d = decidir(ponto, achados, { ...contexto, lugaresDoBairro: await cache.buscar(b.chave, b.parametros) }, noMunicipio);
  }
  if (d.acao === 'manter') manter++;
  else if (d.acao === 'sem_resposta') semResposta++;
  else if (d.acao === 'duvidoso') duvidoso++;
  else mover.push({ u, lat: d.lat, lon: d.lon, distancia: d.distancia, origem: d.origem });
}
cache.salvar();

// O endereço que acompanha o lugar escolhido na Overture (o do CNES às vezes está errado mesmo com o pin certo).
function enderecoDoPin(m: { lat: number; lon: number; origem: string; cnefe?: Casamento }): [string | null, string | null] {
  // CNEFE: o endereço oficial do IBGE no ponto do pin ("Rua Edgard Werneck, s/n").
  if (m.cnefe) return [`${nomeProprio(m.cnefe.rua)}, ${m.cnefe.num || 's/n'}`, m.cnefe.cep?.length === 8 ? m.cnefe.cep : null];
  const e = m.origem === 'overture' ? overture.enderecoEm(m.lat, m.lon) : null;
  return e?.rua && /[a-z]/i.test(e.rua) ? [e.rua.trim(), e.cep && e.cep.length === 8 ? e.cep : null] : [null, null];
}

// 3) Gravar numa transação.
if (!simular) {
  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    for (const m of mover)
      await cliente.query(
        `update unidades set lat_cnes = lat, lon_cnes = lon, lat = $2, lon = $3, tem_localizacao = true, localizacao_origem = $4, rua_mapa = $5, cep_mapa = $6 where id = $1`,
        [m.u.id, m.lat, m.lon, m.origem, ...enderecoDoPin(m)],
      );
    await cliente.query('commit');
  } catch (e) {
    await cliente.query('rollback');
    throw e;
  } finally {
    cliente.release();
  }
}

console.log(`${simular ? 'SIMULAÇÃO: ' : ''}${unidades.length} unidades conferidas (limite de ${LIMITE_KM} km)`);
console.log(`  ponto do CNES confirmado pelo endereço: ${manter}`);
console.log(`  pin no endereço oficial do CNEFE/IBGE:  ${mover.filter((m) => m.origem === 'cnefe').length} (${confirmadosCnefe} deles já estavam no lugar)`);
console.log(`  pin no estabelecimento da Overture Maps: ${mover.filter((m) => m.origem === 'overture').length}`);
console.log(`  pin no estabelecimento achado pelo nome (OSM): ${mover.filter((m) => m.origem === 'estabelecimento').length}`);
console.log(`  pin movido para o endereço:             ${mover.filter((m) => m.origem === 'endereco').length} (${mover.filter((m) => m.distancia == null).length} não tinham ponto)`);
console.log(`  longe, mas endereço fora do bairro do cadastro (fica o CNES): ${duvidoso}`);
console.log(`  endereço não encontrado (fica o CNES):  ${semResposta}`);
if (process.argv.includes('--listar'))
  for (const m of mover.sort((a, b) => (b.distancia ?? 0) - (a.distancia ?? 0)))
    console.log(`${m.u.cnes}\t${m.distancia?.toFixed(2) ?? '-'} km\t${m.origem}\t${m.u.nome} | ${m.u.logradouro} ${m.u.numero ?? ''}, ${m.u.bairro ?? ''}, ${m.u.municipio} -> ${m.lat.toFixed(5)},${m.lon.toFixed(5)}`);
await fecharPool();
