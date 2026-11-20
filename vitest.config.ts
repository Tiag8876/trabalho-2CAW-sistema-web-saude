// Configuração dos testes. Os arquivos rodam um de cada vez porque alguns usam o mesmo banco local
// (o teste do seed apaga e recria dados de teste, e não pode competir com o teste da API).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { fileParallelism: false },
});
