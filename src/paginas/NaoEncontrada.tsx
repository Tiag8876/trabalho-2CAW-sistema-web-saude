// Página para endereços que não existem: o Norte preocupado e um caminho de volta.
import { Link } from 'wouter';
import { EstadoVazio } from '../componentes/Estados';

export function NaoEncontrada() {
  return (
    <EstadoVazio
      tituloPrincipal
      titulo="Essa página não existe"
      texto="O endereço pode ter sido digitado errado ou a página mudou de lugar."
      acao={
        <Link href="/" className="inline-flex min-h-11 items-center rounded-pilula bg-azul px-5 font-semibold text-sobre-azul no-underline">
          Voltar para o início
        </Link>
      }
    />
  );
}
