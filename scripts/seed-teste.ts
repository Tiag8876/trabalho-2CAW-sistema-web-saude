// Popula o banco com dados FICTÍCIOS (is_teste = true) para desenvolver e demonstrar o sistema.
// Repetível: apaga o teste anterior e gera tudo de novo na mesma transação, então rodar duas vezes dá o mesmo resultado.
// Os dados reais (is_teste = false) não são tocados. Uso: npm run seed:teste
import './lib/env.js';
import { obterPool, fecharPool } from '../server/db.js';
import { gerarTeste, limparTeste } from './lib/teste.js';

const cliente = await obterPool().connect();
try {
  await cliente.query('begin');
  await limparTeste(cliente);
  const geradas = await gerarTeste(cliente);
  await cliente.query('commit');
  console.log('Dados de teste gerados (linhas por tabela):');
  console.table(geradas);
} catch (e) {
  await cliente.query('rollback');
  throw e;
} finally {
  cliente.release();
  await fecharPool();
}
