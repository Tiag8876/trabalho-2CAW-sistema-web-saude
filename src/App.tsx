// Componente raiz: decide se mostra a abertura, monta a moldura (Layout) e escolhe a página pela URL.
// A página do design system é carregada sob demanda (lazy) para não pesar na tela inicial.
import { lazy, Suspense, useCallback, useState } from 'react';
import { Route, Switch } from 'wouter';
import { Conteiner, Layout } from './componentes/Layout';
import { Abertura } from './componentes/Abertura';
import { Carregando } from './componentes/Carregando';
import { ProvedorFontes } from './dominio/fontes';
import { prefereMenosMovimento } from './ganchos/useMenosMovimento';
import { Inicio } from './paginas/Inicio';
import { Sobre } from './paginas/Sobre';
import { NaoEncontrada } from './paginas/NaoEncontrada';

const DesignSystem = lazy(() => import('./paginas/DesignSystem'));
const CHAVE_ABERTURA = 'bussola-abertura-vista';

// A abertura aparece uma vez por visita (sessionStorage) e nunca para quem pediu menos movimento.
function deveMostrarAbertura(): boolean {
  if (prefereMenosMovimento()) return false;
  try {
    return sessionStorage.getItem(CHAVE_ABERTURA) !== '1';
  } catch {
    return true;
  }
}

export default function App() {
  const [abertura, setAbertura] = useState(deveMostrarAbertura);
  const terminarAbertura = useCallback(() => {
    setAbertura(false);
    try {
      sessionStorage.setItem(CHAVE_ABERTURA, '1');
    } catch {
      /* sem armazenamento: tudo bem, só reaparece na próxima visita */
    }
  }, []);
  const reverAbertura = useCallback(() => {
    if (!prefereMenosMovimento()) setAbertura(true);
  }, []);

  return (
    <ProvedorFontes>
      {abertura && <Abertura aoTerminar={terminarAbertura} />}
      <Layout>
        <Switch>
          <Route path="/" component={Inicio} />
          <Route path="/sobre">
            <Conteiner className="py-10 sm:py-16">
              <Sobre />
            </Conteiner>
          </Route>
          <Route path="/design">
            <Conteiner className="py-10 sm:py-16">
              <Suspense fallback={<Carregando texto="Carregando o design system..." />}>
                <DesignSystem reverAbertura={reverAbertura} />
              </Suspense>
            </Conteiner>
          </Route>
          <Route>
            <Conteiner className="py-10 sm:py-16">
              <NaoEncontrada />
            </Conteiner>
          </Route>
        </Switch>
      </Layout>
    </ProvedorFontes>
  );
}
