// @vitest-environment jsdom
// Testes dos componentes num navegador simulado (jsdom): textos alternativos do mascote, avisos obrigatórios,
// SAMU 192, abertura que se pula com uma tecla e plano B do front quando a API não responde.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { Norte, DESCRICAO_NORTE, type EstadoNorte } from '../componentes/Norte';
import { Carregando } from '../componentes/Carregando';
import { FaixaUrgencia } from '../componentes/FaixaUrgencia';
import { Abertura } from '../componentes/Abertura';
import { Layout } from '../componentes/Layout';
import { ProvedorFontes } from '../dominio/fontes';
import { FaixaUrgencia as Faixa2 } from '../componentes/FaixaUrgencia';

beforeEach(() => {
  // jsdom não tem matchMedia; simulamos "sem preferência".
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Norte (mascote)', () => {
  const estados: EstadoNorte[] = ['parado', 'pensando', 'feliz', 'preocupado', 'alerta', 'acenando'];
  for (const e of estados) {
    it(`estado "${e}" tem texto alternativo próprio`, () => {
      render(<Norte estado={e} />);
      expect(screen.getByRole('img', { name: DESCRICAO_NORTE[e] })).toBeTruthy();
    });
  }
  it('os 6 textos alternativos são diferentes entre si', () => {
    expect(new Set(Object.values(DESCRICAO_NORTE)).size).toBe(6);
  });
  it('decorativo fica escondido do leitor de tela', () => {
    const { container } = render(<Norte decorativo />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('Carregando e urgência', () => {
  it('Carregando anuncia o texto de status', () => {
    render(<Carregando />);
    expect(screen.getByRole('status').textContent).toContain('Procurando unidades perto de você...');
  });
  it('faixa de urgência liga para o 192 e tem o Norte em alerta junto', () => {
    render(<FaixaUrgencia />);
    expect(screen.getByRole('link', { name: 'Ligar 192 (SAMU)' }).getAttribute('href')).toBe('tel:192');
    expect(screen.getByRole('img', { name: DESCRICAO_NORTE.alerta })).toBeTruthy();
  });
});

describe('ids únicos', () => {
  it('duas faixas de urgência na mesma tela não repetem id', () => {
    const { container } = render(<><Faixa2 /><Faixa2 titulo="Outro título" /></>);
    const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(screen.getByRole('region', { name: 'Outro título' })).toBeTruthy();
  });
});

describe('Abertura', () => {
  it('termina sozinha em menos de 2 segundos', () => {
    vi.useFakeTimers();
    const fim = vi.fn();
    render(<Abertura aoTerminar={fim} />);
    act(() => vi.advanceTimersByTime(1900));
    expect(fim).toHaveBeenCalledTimes(1);
  });
  it('qualquer tecla pula na hora (nunca prende a pessoa)', () => {
    vi.useFakeTimers();
    const fim = vi.fn();
    render(<Abertura aoTerminar={fim} />);
    fireEvent.keyDown(window, { key: 'Tab' });
    act(() => vi.advanceTimersByTime(400));
    expect(fim).toHaveBeenCalledTimes(1);
  });
});

describe('Layout (avisos obrigatórios em toda tela)', () => {
  function renderizar() {
    const { hook } = memoryLocation({ path: '/' });
    return render(
      <Router hook={hook}>
        <ProvedorFontes>
          <Layout>
            <p>conteúdo</p>
          </Layout>
        </ProvedorFontes>
      </Router>,
    );
  }

  it('mostra selo acadêmico, rodapé com SAMU 192 e a fonte com data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ modo: 'online', contem_dados_teste: false, dados: [
        { fonte: 'cnes', arquivo_modificado_em: '2026-11-18T05:48:55Z' },
        { fonte: 'ibge', coletado_em: '2026-11-18T22:32:00Z' },
      ] }),
    }));
    renderizar();
    expect(screen.getAllByText('Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.').length).toBeGreaterThan(0);
    expect(screen.getByRole('complementary', { name: 'Aviso de emergência' }).textContent?.replace(/\s+/g, ' ')).toContain('Informativo. Não substitui atendimento de saúde. Emergência: SAMU 192.');
    for (const l of screen.getAllByRole('link', { name: 'SAMU 192' })) expect(l.getAttribute('href')).toBe('tel:192');
    expect((await screen.findAllByText(/Fonte: CNES/))[0].textContent).toContain('Fonte: CNES/Ministério da Saúde, atualizado em 18/11/2026; IBGE, atualizado em 18/11/2026.');
    expect(screen.queryByText(/modo offline/)).toBeNull();
  });

  it('se a API cair, avisa "Dados de 18/11/2026 (modo offline)" (plano B do front)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderizar();
    expect((await screen.findByText(/modo offline/)).textContent).toContain('Dados de 18/11/2026 (modo offline)');
  });

  it('página aberta com ?teste=1 repassa o pedido para a API', async () => {
    window.history.pushState({}, '', '/?teste=1');
    const buscar = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ modo: 'online', contem_dados_teste: true, dados: [] }) });
    vi.stubGlobal('fetch', buscar);
    renderizar();
    expect(await screen.findByText(/Dados de teste, não são reais/)).toBeTruthy();
    expect(buscar.mock.calls[0][0]).toBe('/api/fontes?teste=1');
    window.history.pushState({}, '', '/');
  });

  it('com dados de teste, mostra "Dados de teste, não são reais"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ modo: 'online', contem_dados_teste: true, dados: [] }),
    }));
    renderizar();
    expect(await screen.findByText(/Dados de teste, não são reais/)).toBeTruthy();
  });
});
