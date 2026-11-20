// Testes da API com supertest: chamam o app Express direto, sem subir servidor.
// O bloco "offline" roda sempre; o bloco "online" só roda se existir um Postgres local carregado (.env).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import request from 'supertest';
import { app } from '../server/app.js';
import { fecharPool } from '../server/db.js';

// Só usa banco de LOCALHOST: estes testes apagam e recriam dados, e nunca devem rodar contra o Neon.
const urlEnv = existsSync('.env') ? readFileSync('.env', 'utf8').match(/^DATABASE_URL=(.+)$/m)?.[1] : undefined;
const urlLocal = urlEnv && /@(localhost|127\.0\.0\.1)[:/]/.test(urlEnv) ? urlEnv : undefined;

describe('API sem banco (plano B)', () => {
  beforeAll(() => {
    delete process.env.DATABASE_URL;
  });

  it('GET /api/saude responde ok e avisa que o banco não está configurado', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
    expect(r.body.banco).toBe('nao_configurado');
  });

  it('GET /api/municipios usa a amostra real e marca modo offline', async () => {
    const r = await request(app).get('/api/municipios');
    expect(r.body.modo).toBe('offline');
    expect(r.body.dados).toHaveLength(92);
    expect(r.body.fonte.atualizado_em).toBe('2026-11-18');
  });

  it('busca sem acento encontra o município com acento', async () => {
    const r = await request(app).get('/api/municipios?q=niteroi');
    expect(r.body.dados[0].nome).toBe('Niterói');
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const r = await request(app).get('/api/nao-existe');
    expect(r.status).toBe(404);
    expect(r.body.erro).toBeDefined();
  });
});

describe.skipIf(!urlLocal)('API com banco local', () => {
  beforeAll(() => {
    process.env.DATABASE_URL = urlLocal;
  });
  afterAll(async () => {
    await fecharPool();
    delete process.env.DATABASE_URL;
  });

  it('banco responde', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.body.banco).toBe('ok');
  });

  it('92 municípios vindos do banco', async () => {
    const r = await request(app).get('/api/municipios');
    expect(r.body.modo).toBe('online');
    expect(r.body.dados).toHaveLength(92);
  });

  it('"sao" traz primeiro quem começa com "sao"', async () => {
    const r = await request(app).get('/api/municipios?q=sao');
    expect(r.body.dados[0].nome.startsWith('São')).toBe(true);
  });

  it('fontes trazem a carga do CNES com a data do arquivo', async () => {
    const r = await request(app).get('/api/fontes');
    const cnes = r.body.dados.find((d: { fonte: string }) => d.fonte === 'cnes');
    expect(cnes.linhas_gravadas).toBeGreaterThan(4000);
    expect(cnes.arquivo_modificado_em).toBeTruthy();
  });
});
