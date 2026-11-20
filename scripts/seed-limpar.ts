// Apaga SÓ os dados de teste (is_teste = true). Os dados reais do CNES e do IBGE continuam no banco.
// Uso: npm run seed:limpar
import './lib/env.js';
import { obterPool, fecharPool } from '../server/db.js';
import { limparTeste } from './lib/teste.js';

const cliente = await obterPool().connect();
try {
  await cliente.query('begin');
  const apagadas = await limparTeste(cliente);
  await cliente.query('commit');
  console.log('Dados de teste apagados (linhas por tabela):');
  console.table(apagadas);
} catch (e) {
  await cliente.query('rollback');
  throw e;
} finally {
  cliente.release();
  await fecharPool();
}
