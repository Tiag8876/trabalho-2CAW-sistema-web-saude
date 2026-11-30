// "Sobre os dados": de onde vêm os dados, de quando são e o que o app não faz.
// Exigida pelo enunciado: fontes, data da última atualização de cada uma e os avisos de uso.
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
          <li>
            <strong>CNEFE – Cadastro Nacional de Endereços para Fins Estatísticos</strong> (IBGE, Censo Demográfico 2022): endereço e coordenada, medida em campo pelo
            recenseador, de cada estabelecimento de saúde. Usado para pôr o pin no endereço exato da unidade. Arquivo de 17/05/2024, baixado em 30/11/2026.
          </li>
          <li>
            <strong>Overture Maps Places</strong> (base aberta de lugares da Linux Foundation; apoio, não governamental): usada só para pôr o pin no prédio certo. Versão de
            18/11/2026, baixada em 26/11/2026.
          </li>
          <li>
            <strong>OpenStreetMap / Nominatim</strong> (apoio, não governamental): conferência do endereço das unidades (consultas de 21 a 27/11/2026), ponto do CEP e contorno dos bairros
            (na hora da busca). Desenho do mapa: <strong>OpenFreeMap</strong>, com dados do OpenStreetMap.
          </li>
          <li>
            <strong>BrasilAPI e ViaCEP</strong> (apoio, não governamentais): rua e bairro do CEP digitado, consultados na hora da busca.
          </li>
        </ul>
      </Cartao>
      <Cartao>
        <h2 className="text-t3 font-bold">Avisos</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Informativo: não substitui atendimento de saúde e não faz diagnóstico. Em emergência, ligue 192 (SAMU).</li>
          <li>O CNES não tem o tipo "maternidade": consideramos maternidade o hospital com centro obstétrico ou com "maternidade" no nome.</li>
          <li>
            Só a rede do SUS aberta ao público: ficam de fora as unidades particulares sem SUS e as públicas de acesso fechado (hospitais e policlínicas militares, da polícia e dos
            bombeiros, e unidades de presídios) e setores da secretaria que não atendem o público (vigilância, coordenação, farmácia, laboratório). Na lista, hospital aparece como "geral 24 h", "geral" ou "especializado", conforme o tipo e o horário cadastrados no CNES.
          </li>
          <li>
            Em parte das unidades o ponto do mapa informado no CNES não bate com o endereço escrito. Conferimos cada unidade, primeiro no CNEFE do IBGE (oficial) e depois em duas bases abertas de apoio, não governamentais: a Overture Maps
            (lugares) e o OpenStreetMap (ruas e lugares). Em 1.068 unidades o pin está no endereço do CNEFE, em 242 no prédio achado na Overture Maps e em 31 no prédio achado no OpenStreetMap; em 105 foi
            para o endereço e a ficha avisa "Pin posicionado pelo endereço (aproximado)". Só movemos com a mesma rua e o mesmo número (ou o nome) batendo e com prova do bairro do cadastro. Nas demais vale o ponto do CNES. O botão "Como chegar" vai até o pin quando ele foi
            conferido no prédio e, nas demais, usa o endereço escrito. A busca por CEP também usa o OpenStreetMap para achar o ponto.
          </li>
          <li>
            O desenho do mapa (ruas, nomes, água e parques) vem do OpenFreeMap, feito com dados do OpenStreetMap: fonte de apoio, não governamental. Ele não mostra comércio nem outros
            pontos, para as unidades de saúde aparecerem.
          </li>
          <li>
            A busca por bairro usa o bairro escrito no cadastro de cada unidade no CNES (não existe lista oficial de bairros no IBGE). O ponto do bairro é a média das unidades dele,
            por isso é aproximado e só aparecem bairros que têm unidade.
          </li>
          <li>As distâncias são em linha reta; o caminho de verdade aparece em "Como chegar". A ordem das listas é uma regra do site (UPA, clínica da família, hospital...), não uma recomendação médica.</li>
          <li>"Perto de mim" só existe no celular: no computador o navegador estima a posição pela rede e erra por quilômetros. A localização é usada só no seu aparelho e não é enviada.</li>
          <li>Os dados podem estar desatualizados em relação à situação real de cada unidade. Confirme antes de ir.</li>
          <li>Nenhum dado pessoal é coletado: sem login, sem cookies de rastreio, sem analytics.</li>
        </ul>
      </Cartao>
    </div>
  );
}
