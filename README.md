# Bússola SUS – RJ

**Qual unidade do SUS procurar e onde ela fica, no estado do Rio de Janeiro.**

- **Link público:** https://2caw-sistema-saude.vercel.app
- **Página "Sobre os dados":** https://2caw-sistema-saude.vercel.app/sobre
- **Dupla:** _(seu nome)_ e Gabriel _(sobrenome)_ — Programação Web, sistema nº 5 do enunciado (`docs/atividade.pdf`)

> Projeto acadêmico. **Não é um serviço oficial do SUS ou do Ministério da Saúde.** Informativo: não substitui atendimento de saúde, não faz diagnóstico nem agendamento. Em emergência, ligue **192 (SAMU)**.

## Problema

Quem precisa de atendimento nem sempre sabe **qual porta do SUS procurar** (UPA, clínica da família, hospital, CAPS, maternidade) nem **qual fica mais perto**. As informações existem em dados abertos (CNES), mas em arquivos técnicos de 230 MB, com nomes como "SMS CF … Ap 40" e, em boa parte das unidades, **coordenadas erradas** (UPAs que caem a 10 ou 20 km do prédio real).

O Bússola SUS transforma esses dados num mapa simples: a pessoa digita o bairro, o CEP ou o município (ou usa a localização do celular), responde "O que você procura?" e vê as unidades mais perto, na ordem que importa (UPA e clínica da família primeiro), com endereço, telefone, horário e "Como chegar".

## Público-alvo

Moradores do estado do RJ que usam o SUS, **com atenção ao público mais velho**: tema claro por padrão, letra legível, botões grandes (toque ≥ 44 px), linguagem simples e poucos passos. Funciona no celular (onde o mapa é a tela inteira) e no computador.

## Fluxo principal

1. Abrir o site → mapa do RJ com as 2.974 unidades da rede do SUS agrupadas.
2. Digitar **bairro, CEP ou município** (ou, no celular, "Ver unidades perto de mim").
3. Responder **"O que você procura?"**: UPA, clínica da família, hospital, maternidade, CAPS ou policlínica, cada uma com a distância da mais perto, ou "Ver tudo, por prioridade".
4. Ver a lista (no celular, puxar a folha para cima abre tudo) e tocar numa unidade → **ficha** com endereço, CEP, telefone, horário, serviços e **Como chegar**.

## Fontes de dados e níveis

Níveis do enunciado: **A** = API com resposta em JSON; **C** = arquivo para baixar e processar. Todas as amostras reais (plano B), com URL, parâmetros e exemplo de resposta, estão em [`data/amostra/`](data/amostra/README.md).

| Fonte | Nível | O que usamos | Como chega ao site |
|---|---|---|---|
| **CNES** – Ministério da Saúde (`s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip`, arquivo de 18/11/2026) | C | unidades ativas do RJ: nome, tipo, endereço, telefone, turno, serviços (`ST_*`), coordenadas | carga no banco (`npm run carga:cnes`) |
| **CNES** – API de dados abertos (`apidadosabertos.saude.gov.br/cnes/...`) | A | tabela de tipos e amostra | amostra do plano B |
| **IBGE** – Localidades, Malhas e Agregados (`servicodados.ibge.gov.br`) | A | 92 municípios, centroides, contornos, população do Censo 2022 | carga no banco (`npm run carga:ibge`) |
| **ViaCEP** e **BrasilAPI** (não governamentais) | A | rua e bairro do CEP digitado | consulta na hora, pelo servidor |
| **OpenStreetMap / Nominatim** (apoio, não governamental) | A | conferir o endereço das unidades, ponto do CEP, contorno dos bairros | cache versionado + consulta na hora |
| **CNEFE – IBGE, Censo 2022** (`ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/33_RJ.zip`) | C | endereço e coordenada medida em campo dos 15.402 estabelecimentos de saúde do RJ | arquivo processado na carga (`npm run carga:cnefe`) e usado para o pin |
| **Overture Maps Places** (apoio, não governamental, Linux Foundation) | C | posição do prédio de cada unidade (29 mil lugares de saúde do RJ) | arquivo `data/geocode/overture_rj.json` |
| **OpenFreeMap** (dados do OpenStreetMap) | – | desenho do mapa-base | carregado pelo navegador |

As fontes de apoio são declaradas no site, em "Sobre os dados". A lista de unidades e todas as informações da ficha vêm do CNES; as fontes de apoio só corrigem **onde fica** o pin.

## Encontramos um erro na fonte oficial (e como tratamos)

Testando o site, vimos UPAs no lugar errado do mapa. Fomos conferir e o erro está **no próprio CNES**: em parte das unidades o **endereço escrito está certo, mas a coordenada (latitude e longitude) está errada**. Exemplos medidos entre o ponto do CNES e o prédio real:

| Unidade | Distância do ponto do CNES até o prédio |
|---|---|
| UPA Magalhães Bastos | 21,4 km (o CNES põe no Centro do Rio) |
| UPA Ilha do Governador | 11,7 km (também no Centro) |
| UPA Engenho de Dentro | 8,0 km |
| UPA Manguinhos | 7,4 km |
| UPA Cidade de Deus | 1,1 km |

O que fizemos, sem inventar nenhum dado:
- A **lista de unidades e tudo o que aparece na ficha** (nome, tipo, endereço, telefone, horário, serviços) continuam vindo **só do CNES**.
- **Só o pin** é corrigido. Primeiro com outra fonte **oficial**, o **CNEFE do IBGE** (Censo 2022), que tem o endereço e a coordenada medida pelo recenseador de cada estabelecimento de saúde. A troca exige a mesma rua, o mesmo número e um nome de unidade de saúde compatível. Só onde o CNEFE não resolve entram duas bases abertas de mapas, a Overture Maps e o OpenStreetMap, declaradas como apoio não governamental, exigindo que o nome (ou o tipo e a mesma rua) bata e que o lugar fique no bairro do cadastro. A regra é conservadora e tem testes (`scripts/lib/conferencia.ts`, `tests/conferencia.test.ts`). Na dúvida, fica o ponto do CNES.
- O **ponto original do CNES fica guardado** no banco (`lat_cnes`, `lon_cnes`), e a ficha diz de onde veio cada pin ("Pin conferido na Overture Maps", "posicionado pelo endereço").
- **Resultado em 30/11/2026:**

  | Pin | Unidades |
  |---|---|
  | No endereço oficial do CNEFE (IBGE) | 1.068 (428 já estavam certos) |
  | No prédio, pela Overture Maps | 242 |
  | No prédio, pelo OpenStreetMap | 31 |
  | No endereço (rua achada no OpenStreetMap) | 105 |
  | Ponto do CNES | 1.528 |

## Regras sobre os dados (e por quê)

- **Só a rede do SUS aberta ao público.** Entram unidades públicas e as privadas/filantrópicas conveniadas. Saem 1.088 particulares sem SUS e 64 que não são porta para o cidadão: hospitais e policlínicas militares, da polícia, dos bombeiros e de presídios, além de setores da secretaria (vigilância, coordenação, farmácia, NASF, laboratório). O campo `CO_AMBULATORIAL_SUS` sozinho não serve: ele marca "NÃO" em muitos CAPS e UBS municipais.
- **Maternidade não é tipo no CNES:** é o hospital com centro obstétrico ou com "maternidade" no nome.
- **Pins corrigidos:** o pin vai para o endereço do CNEFE do IBGE (1.068 unidades), para o prédio achado na Overture Maps (242) ou no OpenStreetMap (31), ou para o endereço (105). A troca só acontece quando o nome, ou o tipo e a mesma rua, batem e há prova do bairro do cadastro (`scripts/lib/conferencia.ts`, com testes). O ponto original do CNES fica guardado (`lat_cnes`, `lon_cnes`).
- **Ordem das listas** (`src/util/prioridade.ts`):
  - primeiro as unidades do bairro buscado;
  - depois por tipo: UPA → clínica da família → hospital → maternidade → policlínica → CAPS;
  - entre hospitais: geral 24 h → geral → especializado;
  - a UPA e o hospital geral 24 h mais perto sempre aparecem.

  É uma regra de organização, não uma recomendação médica.
- **Distância em linha reta**, calculada no navegador.

## Esquema do banco (PostgreSQL)

Migrations em SQL puro, numeradas, em [`db/migrations/`](db/migrations). Todas as tabelas têm `is_teste` para separar dados inventados dos reais.

```mermaid
erDiagram
  cargas ||--o{ municipios : "carga_id"
  cargas ||--o{ unidades : "carga_id"
  cargas ||--o{ contagens_carga : "carga_id"
  cargas ||--o{ malhas_municipio : "carga_id"
  municipios ||--o{ unidades : "municipio_id"
  municipios ||--o{ bairros : "municipio_id"
  municipios ||--|| malhas_municipio : "municipio_id"
  municipios ||--o{ contagens_carga : "municipio_id"
  tipos_unidade ||--o{ unidades : "tipo_id"
  bairros ||--o{ unidades : "bairro_id"

  cargas { serial id PK; text fonte; text url; timestamptz arquivo_modificado_em; timestamptz coletado_em; int linhas_lidas; int linhas_gravadas; bool is_teste }
  municipios { int id PK "código IBGE"; text nome; text nome_busca; float lat; float lon; int populacao "Censo 2022"; bool is_teste }
  malhas_municipio { int municipio_id PK; jsonb geometria "contorno IBGE"; bool is_teste }
  tipos_unidade { int id PK "TP_UNIDADE"; text descricao; text categoria; bool is_teste }
  bairros { serial id PK; int municipio_id FK; text nome; bool is_teste }
  unidades { serial id PK; text cnes UK; text nome; int tipo_id FK; int municipio_id FK; text logradouro; text bairro; text cep; text telefone; float lat; float lon; text turno; bool atende_sus; bool eh_maternidade; text localizacao_origem; float lat_cnes; float lon_cnes; text rua_mapa; bool is_teste }
  contagens_carga { int carga_id PK; int municipio_id PK; text categoria PK; int quantidade; bool is_teste }
```

- `cargas`: cada carga feita (fonte, URL, data do arquivo e quantas linhas). É de onde sai o "atualizado em" de cada tela.
- `municipios` / `malhas_municipio`: os 92 municípios do IBGE, com centro, população e contorno.
- `tipos_unidade`: os tipos do CNES e a categoria que o site mostra.
- `unidades`: a ficha pública de cada unidade. **Não guarda** razão social, CNPJ nem e-mail.
- `contagens_carga`: quantas unidades de cada tipo por município em cada carga, para o histórico.

## Como rodar

### Usar
Abra https://2caw-sistema-saude.vercel.app. Nada para instalar.

### Rodar na sua máquina (Node 22 e PostgreSQL 16)

```bash
npm install
cp .env.example .env              # DATABASE_URL do banco local (nunca versionar o .env)
service postgresql start
npm run db:migrar                 # cria as tabelas
npm run carga:ibge                # municípios, centroides, contornos e população (IBGE)
npm run carga:cnes -- --baixar    # baixa o CNES (57 MB) e grava as unidades do RJ
npm run carga:cnefe -- --baixar   # CNEFE do IBGE (340 MB): endereço e coordenada dos estabelecimentos de saúde
npm run carga:overture            # lugares de saúde da Overture Maps (opcional: o arquivo já está no repositório)
npm run carga:conferir            # corrige os pins (usa o cache das consultas)
npm run amostras:gerar            # atualiza o plano B
npm run dev                       # API em :3001 e site em :5173
```

Testes e build:

```bash
npm test          # 145 testes (Vitest): regras de carga, conferência dos pins, prioridade, API, contraste AA
npm run build
```

### Produção
Um único projeto na Vercel: o site sai do build do Vite (`dist/`) e a API Express roda como função (`api/index.ts`). O banco é o Neon (PostgreSQL), ligado pela variável `DATABASE_URL` da Vercel. A carga roda na máquina de desenvolvimento e vai para o Neon com `NEON_URL=… npm run neon:copiar`, que copia só dados reais.

### Plano B
Se o banco não responder, a API usa as amostras reais de `data/amostra/` e devolve `modo: "offline"`. O site então mostra "Dados de <data> (modo offline)".

### Dados de teste
Com `npm run seed:teste` / `npm run seed:limpar`, todas as linhas ficam com `is_teste = true`, os nomes levam "Teste", os códigos ficam fora da faixa real e os pontos ficam no mar. A API só devolve esses dados com `?teste=1` e, nesse caso, o site mostra "Dados de teste, não são reais". Nunca vão para a produção.

## Privacidade, segurança e acessibilidade

- **Dados:** só públicos e agregados. Sem login, sem cookies de rastreio, sem analytics.
- **Localização do celular:** usada só no navegador, para calcular as distâncias; não é enviada ao servidor.
- **Chaves:** só em variável de ambiente (`.env.example` versionado, `.env` ignorado). Nenhuma API usada exige chave.
- **Em toda tela:**
  - "Fonte: …, atualizado em …";
  - selo "Projeto acadêmico";
  - faixa fixa "Informativo. Não substitui atendimento de saúde. Emergência: SAMU 192.";
  - estados de carregando, vazio e erro.
- **Acessibilidade:** tudo em português simples, navegação por teclado com foco visível, contraste AA conferido por teste automático nos temas claro e escuro, pins que diferem pela forma e não só pela cor, lista em texto como alternativa ao mapa, respeito a "reduzir movimento" e verificação com axe-core.

## Limitações conhecidas

- **Dados do CNES:** o cadastro pode estar desatualizado (horário, telefone, unidade fechada). Confirme antes de ir.
- **Pins:** 1.528 unidades continuam no ponto do CNES. Em 910 delas o ponto fica a até 1 km da rua do endereço, sem conferência no nível do prédio; as outras 618 não puderam ser conferidas (endereço não encontrado ou sem prova do bairro). As fontes de posição (Overture, OpenStreetMap) não são oficiais.
- **Regras pelo nome:** "acesso fechado", "hospital especializado" e "clínica da família × centro de saúde" são decididos pelo nome, porque o CNES não tem esses campos. Algum caso pode escapar.
- **"Hospital geral 24 h"** usa o horário do cadastro. Não mede o tamanho real do hospital.
- **Distâncias:** em linha reta. O caminho real aparece em "Como chegar".
- **"Perto de mim":** só no celular. No computador o navegador estima a posição pela rede e erra por quilômetros, então lá a busca é por CEP, bairro ou município. No celular, se a leitura vier imprecisa, o site avisa e deixa arrastar o pin.
- **Bairros:** vêm do texto do cadastro de cada unidade (o IBGE não tem lista de bairros). Só aparecem bairros que têm unidade, e alguns nomes vêm cortados ("Recreio dos Bandeira").
- **Fora do escopo desta versão:** o questionário de orientação, o chatbot do Norte e a página de vazios assistenciais previstos no plano não foram implementados. O foco ficou no fluxo principal (achar a unidade certa e perto).
- **Desempenho no celular:** o Lighthouse com rede lenta simulada fica entre 64 e 72, porque o mapa é pesado. Acessibilidade fica em 100.

## Adaptações em relação ao enunciado

| Enunciado | Usamos | Por quê |
|---|---|---|
| Google AI Studio / Antigravity | Claude Code (na web) | ferramenta de IA disponível para a dupla; mesmo método: prompt-base, etapas pequenas, testes e commits |
| SQLite | PostgreSQL (Neon) | banco gratuito que funciona com a Vercel |
| Script em Python | scripts em Node/TypeScript | uma linguagem só no projeto inteiro |
| Cloud Run | Vercel | site e API num projeto só, plano gratuito |

## Prompts usados

Usamos o Claude Code (assistente de IA) do começo ao fim, em etapas pequenas: cada pedido era testado e virava commit.

- **[`docs/prompts-usados.md`](docs/prompts-usados.md): todos os prompts, na íntegra e em ordem.** São 60 mensagens, do pedido inicial (que traz o prompt-base e o prompt do MVP) até a entrega, mais as 10 respostas às perguntas de múltipla escolha que o assistente fez no caminho. Só foram omitidas a conexão do banco (senha) e informações internas do Neon.
- [`docs/prompts.md`](docs/prompts.md): o que foi feito a partir de cada pedido e o que precisou ser corrigido.
- [`CLAUDE.md`](CLAUDE.md): as regras fixas do projeto, lidas pelo assistente no começo de toda sessão.

## Organização do código

```
api/index.ts          função da Vercel (Express)
server/               rotas da API, acesso ao banco, plano B
src/                  site (React + Vite + Tailwind)
  componentes/        mapa, busca, ficha, "O que você procura?", logotipo, mascote
  util/               regras puras e testadas (distância, prioridade, bairro, localização, rota)
scripts/              cargas (IBGE, CNES, Overture), conferência dos pins, amostras, seed de teste
db/migrations/        esquema do banco em SQL
data/amostra/         amostras reais (plano B) e registro das APIs
data/geocode/         cache das consultas de posição (Nominatim, Overture)
tests/                testes (Vitest)
docs/                 enunciado, prompts usados e histórico de cada pedido
```

Commits pequenos em português no formato `tipo: descrição` (`feat`, `fix`, `dados`, `docs`, `estilo`, `teste`).

## Como atendemos aos critérios de avaliação

| Critério | Onde ver |
|---|---|
| Uso correto das APIs e dos dados (25%) | requisições reais a CNES, IBGE, CEP e Nominatim; tratamento de erro e modo offline (`server/app.ts`); plano B em `data/amostra/`; fontes citadas em toda tela e em `/sobre` |
| Qualidade da solução em saúde (20%) | regra "só SUS aberto ao público"; tipos e prioridade explicados; pins conferidos; nenhum diagnóstico nem recomendação médica |
| Interface e acessibilidade (20%) | celular e computador; teclado; contraste AA testado; tema claro padrão; letra e toque grandes |
| Código e organização (15%) | estrutura acima, 145 testes, migrations, commits pequenos, este README |
| Privacidade e ética (10%) | sem dado pessoal; localização só no navegador; avisos "não substitui atendimento" e SAMU 192 fixos |
| Apresentação (10%) | vídeo de até 5 minutos com o fluxo principal (entregue à parte) |

## Créditos dos dados

CNES/DATASUS – Ministério da Saúde; IBGE; ViaCEP; BrasilAPI; © colaboradores do OpenStreetMap (ODbL); OpenMapTiles; OpenFreeMap; Overture Maps Foundation.
