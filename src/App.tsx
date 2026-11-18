// Tela provisória (etapas 1 e 2): mostra que o front está no ar e consulta /api/saude
// para provar que front e back estão juntos no mesmo deploy.
import { useEffect, useState } from 'react';

type Estado = 'carregando' | 'ok' | 'erro';
type Saude = { banco: 'ok' | 'indisponivel' | 'nao_configurado' };

export default function App() {
  const [estado, setEstado] = useState<Estado>('carregando');
  const [banco, setBanco] = useState<Saude['banco'] | null>(null);

  useEffect(() => {
    fetch('/api/saude')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Saude) => {
        setBanco(d.banco);
        setEstado('ok');
      })
      .catch(() => setEstado('erro'));
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <p className="bg-marinho px-4 py-2 text-center text-sm text-white">
        Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde.
      </p>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
        <h1 className="text-3xl font-bold text-marinho">Bússola SUS</h1>
        <p className="mt-2 text-lg">Encontre a unidade de saúde certa no estado do Rio de Janeiro.</p>
        <p className="mt-6 text-texto-sec" role="status">
          {estado === 'carregando' && 'Verificando a API...'}
          {estado === 'ok' && banco === 'ok' && 'API no ar e banco de dados conectado (etapa 2).'}
          {estado === 'ok' && banco !== 'ok' && 'API no ar em modo offline: usando as amostras reais de 18/11/2026 (etapa 2).'}
          {estado === 'erro' && 'Não foi possível falar com a API.'}
        </p>
      </main>
      <footer className="border-t border-black/10 px-4 py-3 text-center text-sm">
        Informativo. Não substitui atendimento de saúde. Emergência: <strong>SAMU 192</strong>.
      </footer>
    </div>
  );
}
