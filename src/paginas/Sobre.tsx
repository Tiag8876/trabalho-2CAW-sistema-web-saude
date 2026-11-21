// "Sobre os dados": de onde vêm os dados, de quando são e o que o app não faz.
// Versão inicial; a versão completa (com todas as limitações e regras) chega na etapa 11.
import { useFontes } from '../dominio/fontes';
import { formatarData } from '../util/datas';
import { Cartao } from '../componentes/Cartao';

export function Sobre() {
  const f = useFontes();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-t1 font-extrabold">Sobre os dados</h1>
      <Cartao>
        <h2 className="text-t3 font-bold">Fontes</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            <strong>CNES – Cadastro Nacional de Estabelecimentos de Saúde</strong> (Ministério da Saúde, dados abertos). Arquivo de{' '}
            {formatarData(f.cnes)}. Só estabelecimentos ativos do estado do RJ e dos tipos UBS, UPA/pronto-socorro, hospital, CAPS e
            policlínica.
          </li>
          <li>
            <strong>IBGE</strong>: lista de municípios, ponto central de cada município e população do Censo 2022. Coletado em{' '}
            {formatarData(f.ibge)}.
          </li>
        </ul>
      </Cartao>
      <Cartao>
        <h2 className="text-t3 font-bold">Avisos</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Informativo: não substitui atendimento de saúde e não faz diagnóstico. Em emergência, ligue 192 (SAMU).</li>
          <li>O CNES não tem o tipo "maternidade": consideramos maternidade o hospital com centro obstétrico ou com "maternidade" no nome.</li>
          <li>
            Em parte das unidades o ponto do mapa informado no CNES não bate com o endereço escrito. Conferimos cada endereço no OpenStreetMap (fonte de apoio, não governamental): em 235
            unidades o pin foi colocado no endereço e a ficha avisa "Pin posicionado pelo endereço (aproximado)". Nas demais vale o ponto do CNES. O botão "Como chegar" usa sempre o endereço
            escrito. A busca por CEP também usa o OpenStreetMap para achar o ponto.
          </li>
          <li>Os dados podem estar desatualizados em relação à situação real de cada unidade. Confirme antes de ir.</li>
          <li>Nenhum dado pessoal é coletado: sem login, sem cookies de rastreio, sem analytics.</li>
        </ul>
      </Cartao>
    </div>
  );
}
