// Grava na tabela tipos_unidade os tipos do CNES que o app usa, com a descrição oficial
// (amostra real da API do CNES em data/amostra/). Usado pela carga do CNES e pelo seed de teste,
// para que o seed funcione mesmo num banco onde a carga do CNES ainda não rodou.
import { readFileSync } from 'node:fs';
import type pg from 'pg';
import { CATEGORIA_POR_TIPO } from './normalizar.js';

export async function garantirTiposReais(c: pg.PoolClient): Promise<void> {
  const tiposApi: { codigo_tipo_unidade: number; descricao_tipo_unidade: string }[] = JSON.parse(
    readFileSync('data/amostra/cnes_api_tipounidades.json', 'utf8'),
  ).tipos_unidade;
  const descricao = new Map(tiposApi.map((t) => [String(t.codigo_tipo_unidade), t.descricao_tipo_unidade]));
  for (const [id, categoria] of Object.entries(CATEGORIA_POR_TIPO)) {
    await c.query(
      `insert into tipos_unidade (id, descricao, categoria) values ($1, $2, $3)
       on conflict (id) do update set descricao = excluded.descricao, categoria = excluded.categoria`,
      [Number(id), descricao.get(id) ?? `Tipo ${id}`, categoria],
    );
  }
}
