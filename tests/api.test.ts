// Testes da API com supertest: chamam o app Express direto, sem subir servidor.
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../server/app.js';

describe('API', () => {
  it('GET /api/saude responde ok', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const r = await request(app).get('/api/nao-existe');
    expect(r.status).toBe(404);
    expect(r.body.erro).toBeDefined();
  });
});
