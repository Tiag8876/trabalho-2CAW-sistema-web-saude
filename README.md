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

Usamos o Claude Code (assistente de IA) do começo ao fim, em etapas pequenas: cada pedido era testado e virava commit. Abaixo estão **todos os prompts**: 60 mensagens, do pedido inicial (que traz o prompt-base e o prompt do MVP) até a entrega, mais as 10 respostas às perguntas de múltipla escolha que o assistente fez no caminho. O que foi feito a partir de cada pedido está em [`docs/prompts.md`](docs/prompts.md), e as regras fixas lidas pelo assistente em toda sessão estão em [`CLAUDE.md`](CLAUDE.md).

<details>
<summary><strong>Ver todos os prompts (clique para abrir)</strong></summary>

Todas as mensagens que a dupla enviou ao assistente de IA (Claude Code, na web) durante o desenvolvimento, na ordem em que foram enviadas e sem edição de conteúdo. Também estão as respostas às perguntas de múltipla escolha que o assistente fez no caminho. Horário de Brasília.

Foi omitido apenas o que não pode ser publicado: a conexão do banco de dados (com senha), endereços internos do Neon e um esquema SQL colado da tela do Neon. O que foi feito a partir de cada pedido, e o que precisou ser corrigido, está em [`docs/prompts.md`](docs/prompts.md). As regras fixas usadas em toda sessão (o "prompt-base") estão em [`CLAUDE.md`](CLAUDE.md).

#### 1. 18/11/2026 18:56

> [anexou o enunciado: docs/atividade.pdf] Você vai construir do zero, neste repositório, o projeto de uma atividade de Programação Web. Você está no Claude Code na web: trabalha numa máquina na nuvem com o repositório clonado do meu GitHub, e eu acompanho pelo navegador. Eu não rodo nada no meu computador; tudo que precisar ser executado, você executa aí.
>
> SISTEMA: Nº 5 – Bússola SUS. Recorte geográfico: estado do Rio de Janeiro.
>
> ANTES DE TUDO
> 1. Mova atividade.pdf (ele também está no github) para docs/ e leia o enunciado inteiro. Valem para mim: as Regras gerais (seção 3), o Bloco Comum, o Prompt de Dados de Teste e toda a seção do sistema 5 (funcionamento, fontes, cuidados, Prompt do MVP, critérios de aceite e Desafio extra). Onde o PDF fala em Antigravity, SQLite ou script Python, adapte para a stack abaixo e registre a mudança no README.
> 2. Crie um CLAUDE.md na raiz com o resumo das regras do projeto (stack, privacidade, plano B, rodapé, fonte e data em toda tela, identidade visual, mascote, chatbot, padrão de commits). Cada sessão nova começa do zero e lê esse arquivo, então ele precisa bastar sozinho.
> 3. Teste de verdade, daí da máquina (curl), cada fonte: arquivo de estabelecimentos do CNES em dados abertos, API de Localidades do IBGE, população municipal do IBGE (SIDRA) e ViaCEP/BrasilAPI. Mostre URL, parâmetros, status, colunas/campos e quantos registros do RJ têm latitude e longitude. Salve amostras reais em data/amostra/ (plano B). Se a rede bloquear algum domínio, me diga exatamente qual liberar e pare. Não invente endpoint, coluna nem dado.
> 4. Faça a AVALIAÇÃO DE VIABILIDADE descrita na seção DESIGN.
> 5. Me apresente o plano (suposições, esquema do banco com mínimo de 3 tabelas e PK/FK, telas, direção de design, mascote, chatbot e etapas) e espere meu OK.
>
> STACK E ARQUITETURA (tudo num único projeto na Vercel)
> - Front: React + Vite + TypeScript, Tailwind, Motion (Framer Motion) para animações, React Leaflet com OpenStreetMap.
> - Back: Express servindo /api, no formato que a Vercel aceita sem configuração. Confira na documentação atual da Vercel como juntar Express e Vite no mesmo projeto antes de montar a estrutura.
> - Banco: PostgreSQL. Na sua máquina, Postgres 16 local (service postgresql start) para desenvolver; produção no Neon, pela variável DATABASE_URL que já está no ambiente. Migrations e seed versionados.
> - Carga do CNES: script de linha de comando que você roda aí na máquina e grava no banco (local e depois no Neon). Nunca dentro de uma função da Vercel. Manter só estabelecimentos ativos do RJ, normalizar nomes e tipos, índice por município. Sem coordenadas: fica na lista marcado "sem localização no mapa", nunca escondido.
> - O front lê só da /api. Chaves só em variável de ambiente; .env.example no repositório e .env no .gitignore.
>
> DESIGN, ANIMAÇÕES, MASCOTE E CHATBOT
> Quero um produto com cara de app profissional, marcante, nada de template.
>
> Avaliação de viabilidade (antes de qualquer código de interface)
> - Limites reais do que vamos usar (plano gratuito da Vercel, Neon gratuito, GitHub), consultando a documentação atual, e o impacto de cada item desta seção nesses limites.
> - Orçamento de peso: tamanho máximo do JavaScript inicial, carregamento sob demanda (lazy) do mapa, do chatbot e das animações, e meta de Lighthouse (desempenho e acessibilidade acima de 90 no celular).
> - O que você recomenda cortar ou simplificar, se algo não couber. Espere meu OK.
>
> Identidade
> - Logotipo original em SVG: uma bússola/rosa dos ventos. Não use, copie nem imite a marca do SUS, do Ministério da Saúde, do gov.br ou o Zé Gotinha, e não use cruz vermelha sobre branco. Paleta própria inspirada no azul e no verde da saúde pública, com contraste AA verificado.
> - Selo em toda tela: "Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde."
> - Antes de codar, me mostre a direção visual: paleta com hex, tipografia, tokens de espaçamento e raio, componentes-chave e o conceito de cada animação.
>
> Animações (SVG + Motion/CSS, feitas em código, sem arquivos de terceiros)
> - Abertura: o logotipo se desenha e a agulha da bússola gira e para apontando para o conteúdo.
> - Loading: a bússola procurando o norte, com texto de status ("Procurando unidades perto de você...").
> - Resultado: a agulha aponta para a unidade selecionada; pins do mapa entram em sequência, diferenciados por ícone e forma (não só por cor), com agrupamento.
> - No celular, resultados num painel deslizante sobre o mapa. Transições entre telas e cards, skeletons, ilustrações próprias nos estados de vazio e erro, microinterações nos botões, modo escuro.
> - Regras: respeitar prefers-reduced-motion (troca por versões estáticas), nada piscando, animação nunca bloqueia o uso, foco visível e teclado em tudo, alternativa em texto para o mapa. A busca por município responde em menos de 2 s.
>
> Mascote
> - Personagem original, fofo e simples, ligado à bússola. Sugestão de nome: "Norte" (pode propor outros). Feito em SVG com partes animáveis.
> - Estados: parado (respira e pisca), pensando (durante loading), feliz (resultado encontrado), preocupado (erro ou sem dados), alerta (urgência, sempre junto do SAMU 192).
> - Aparece no chatbot, nos estados de vazio e erro e na abertura, sem poluir a tela. Texto alternativo em todos.
>
> Chatbot do Norte (sem IA, sem chamadas a modelos)
> - Roda 100% no navegador. Roteiro em content/chatbot.json (intenções, palavras-chave, sinônimos, respostas e ações), fácil de editar e de explicar na apresentação.
> - Conversa guiada por botões, com campo de texto opcional que entende palavras-chave (sem acento, minúsculas, sinônimos e erros comuns de digitação).
> - O que ele faz:
>   1) ajuda a escolher o tipo de unidade (UBS, UPA, hospital, CAPS, maternidade) usando a mesma regra do questionário;
>   2) busca unidades perto de um município ou CEP e abre o resultado no mapa;
>   3) explica, em linguagem simples, o que é cada tipo de unidade e quando procurar;
>   4) responde dúvidas frequentes sobre o SUS com fonte oficial citada em cada resposta (por exemplo, documentos para atendimento e Cartão SUS);
>   5) explica de onde vêm os dados do app, a data da última carga e as limitações;
>   6) "como chegar" para a unidade escolhida.
> - Segurança: se a mensagem tiver sinais de urgência (por exemplo, dor no peito, falta de ar, desmaio, sangramento forte, convulsão, avc), interrompe o fluxo e mostra SAMU 192 em destaque. Em sofrimento emocional, mostra o CAPS mais próximo e CVV 188. Nunca diagnostica nem sugere remédio, e diz isso quando perguntarem.
> - Privacidade: nada do que é digitado sai do navegador, não vai para o servidor, não é salvo no banco nem em analytics. Aviso no início do chat: "Não digite nome, CPF ou dados pessoais."
> - Sempre tem saída: "não entendi" oferece opções em botões e o caminho para o questionário.
> - Acessível: área de mensagens com aria-live, navegação por teclado, botão grande para abrir e fechar, funciona com leitor de tela.
> - Testes automatizados do roteiro: cada intenção, a detecção de urgência e o fallback.
>
> ETAPAS (pequenas, nesta ordem)
> (1) estrutura do projeto e deploy mínimo na Vercel, para eu ter link de prévia desde o começo;
> (2) carga do CNES, IBGE e banco;
> (3) seed de dados de teste com a coluna is_teste e o aviso "Dados de teste, não são reais";
> (4) identidade visual, design system, mascote e animações base (abertura e loading);
> (5) busca por município/CEP e "usar minha localização" (processada só no navegador);
> (6) questionário com regras em content/orientacao.json, sem diagnosticar e com SAMU 192 em destaque na urgência;
> (7) resultado em lista e mapa, distância, filtros por tipo e serviço, botão "como chegar";
> (8) chatbot do Norte;
> (9) página de vazios assistenciais (unidades por 10 mil habitantes);
> (10) desafio extra: unidade mais próxima por bairro e ranking;
> (11) acessibilidade, carregando/vazio/erro, página "Sobre os dados", polimento das animações e revisão do orçamento de peso;
> (12) carga final no Neon e README.
>
> COMO TRABALHAR
> - Ao fim de cada etapa: teste aí na máquina (servidor rodando, curl nas rotas, testes automatizados simples e, se conseguir, navegador headless para conferir as telas). Faça commits pequenos com mensagem em português, dê push e me diga em poucas linhas o que mudou e o que eu devo olhar no link de prévia da Vercel. Pare e espere meu OK.
> - Explique cada arquivo novo em 2 linhas, em linguagem de estudante, para eu conseguir defender o código.
> - Registre em docs/prompts.md cada pedido meu e o que precisou ser corrigido.
> - Você não acessa minha conta da Vercel: quando eu precisar clicar em algo lá (variáveis de ambiente, domínio), me passe o passo a passo exato. Quando eu mandar o link, teste com curl.
>
> ENTREGA FINAL
> Link público na Vercel, código no GitHub e README com: problema, ferramenta usada (Claude Code na web), fontes (URL, nível A/B/C, exemplo de resposta, data da coleta), esquema do banco (diagrama Mermaid), como rodar, como fazer a carga e como popular e limpar os dados de teste, decisões (incluindo as adaptações em relação ao PDF), limitações conhecidas e os prompts usados.
>
> Comece pelo item 1 de "ANTES DE TUDO".

*Pergunta do assistente (18/11/2026 18:57):* A rede desta máquina bloqueou (403 no proxy) quase todas as fontes: servicodados.ibge.gov.br, apisidra.ibge.gov.br, viacep.com.br, brasilapi.com.br, dadosabertos.saude.gov.br, apidadosabertos.saude.gov.br, opendatasus.saude.gov.br, tile.openstreetmap.org, vercel.com e neon.com. Como você quer liberar esses domínios?  
*Resposta escolhida:* **Eu libero manualmente**

*Pergunta do assistente (18/11/2026 18:58):* Parei nos testes das fontes porque a rede bloqueou os domínios. Depois de colar a lista em Domínios permitidos (servicodados.ibge.gov.br, apisidra.ibge.gov.br, viacep.com.br, brasilapi.com.br, dadosabertos.saude.gov.br, apidadosabertos.saude.gov.br, opendatasus.saude.gov.br, s3.sa-east-1.amazonaws.com, tile.openstreetmap.org, vercel.com, neon.com), como seguimos?  
*Resposta escolhida:* **Já liberei, pode retestar**

#### 2. 18/11/2026 19:27

> https://2caw-sistema-saude.vercel.app

*Pergunta do assistente (18/11/2026 19:29):* O link https://2caw-sistema-saude.vercel.app responde 404 em todas as rotas porque a Vercel publica o branch main, que só tem o PDF. O código está no branch claude/adoring-fermat-sbo32i. Como resolvemos?  
*Resposta escolhida:* **Trocar o branch de produção (Recommended)**

#### 3. 20/11/2026 10:33

> Pode voltar ao trabalho. Não na massa. Seja excelente e sempre quando acabar uma tarefa, revise o que você fez para verificar se está excelente mesmo.

#### 4. 20/11/2026 10:47

> Ok

#### 5. 20/11/2026 11:05

> Cara, tá horrível. Tá horrível. Tá muito minimalista, tá muito esquisito. Tá com muita cara de falta de vontade de fazer esse site. Eu quero um site com um design maravilhoso, com uma inteligência visual maravilhosa, uma identidade visual linda. Isso é um site muito estático e básico, entendeu? Horroroso. Eu quero um site maravilhoso, um site realmente lindo, sabe? Um site que a pessoa abre e fala, cara, que site lindo. Entende?

#### 6. 20/11/2026 11:45

> Queria algo leve, tá? Mas não que seja minimalista, entende? Não ser minimalista, mas assim, ser lindo, ser maravilhoso, não ser com cara de inteligência artificial, sabe? Eu quero que seja algo que pareça ser feito realmente com detalhes, com sabe, mano, algo lindo mesmo. Consegue me entender? Eu queria de coração fazendo um design perfeito, assim, tá horrível, mano. Tá horrível. De verdade. Agora eu vou colocar você num modelo melhor pra você pensar em estratégias, pensar em design, pensar num design system que seja muito completo e de acordo com essa ideia, sabe? Eu acho que o ideal aqui é fazer um design que seja limpo, mas ao mesmo tempo um design que seja, nossa, com animação, um design que seja bom para a pessoa enxergar o site, entende? De uma forma prática.

#### 7. 20/11/2026 11:51

> Eu acho que é isso, você tem que realmente pensar em coisas de forma bem cuidadosa e parar com esse design ruim e cru de inteligência artificial e pensar como um designer mesmo, entende?

#### 8. 20/11/2026 12:03

> Não, eu não vou colocar nada de novo. Você que vai verificar e vai pesquisar e vai fazer. Você tem capacidade para isso.

#### 9. 20/11/2026 12:09

> Eu quero um mapa interativo também já nessa página inicial, talvez na segunda sessão, não sei, mas tentar nessa página inicial.

*Pergunta do assistente (20/11/2026 12:09):* Para o mapa interativo na página inicial, qual montagem você prefere?  
*Resposta escolhida:* **Mapa interativo já na 1ª tela**

#### 10. 20/11/2026 12:26

> Não, o mapa tem que ser muito melhor que isso aí, cara. Eu tô falando de mapa interativo, onde vai ter zoom, onde vai ter como clicar em cada unidade, veja as informações da unidade, como endereço, CEP, e a categoria e tudo mais. Eu quero um mapa realmente de verdade, um mapa como se fosse algo muito completo, entendeu?

#### 11. 20/11/2026 12:42

> Suba o commit para eu conseguir, porque já tem um deploy automático, então não preciso mexer na vercel, certo?

#### 12. 20/11/2026 12:43

> Eu autorizo tudo.

#### 13. 20/11/2026 12:46

> Então, cara, aqui no mobile e também no computador tem que ter uma forma aqui de abrir o mapa de um full screen, entendeu? Também parece que quando eu clico, por exemplo, pra ouvir no mapa, acho que também tinha que abrir uma permissão aí pra ter localização da pessoa, né? Pra chegar ali onde a pessoa realmente tá. Né, e o mapa redirecionaria para as localizações mais próximas. E além disso, né, o que você está falando aí também sobre buscar por CEP e as informações também das clínicas e itens tem que ser um pouquinho menor no mobile, porque a pessoa tem que fazer tipo um scroll para ver todas as informações. E além disso, quando eu coloco o município, parece que ele vai para um lugar... Qualquer lugar do município. Eu acho que a gente tinha que fazer de uma forma que, ao colocar o município, ele... Não sei te dizer, né, mano? Não sei se ir pro centro do município. Por exemplo, quando a gente coloca o Rio de Janeiro, o município do Rio, eu acho que tinha que enquadrar todo o município do Rio, ficar aparecendo todo o município do Rio. Entendeu? Eu sei que o município do Rio é muito grande, então, mas de qualquer forma, eu não sei o que a gente pode fazer. Aí você tem que pensar numa estratégia legal.

#### 14. 20/11/2026 13:01

> ESTÁ APARECENDO HOSPITAIS PARTICULARES TAMVÉM. NOSSO SITE DEVE SER ALIMENTADO APENAS COM AS APIS QUE ESTAO NA DOCUMENTAÇÃO, QUE SAO A DE SAUDE PUBLICA, COMO ESTAVA ANTES

#### 15. 20/11/2026 13:03

> Vamos fazer uma regra de design aqui. Toda sessão, cara, ela deve ter um tamanho fixo. Pra gente entender que existem tamanhos diferentes de tela, né? Eu tô, por exemplo, tô no computador com uma tela gigante. Mas outras pessoas podem estar no notebook ou no telefone, né? É, mas aqui eu tô me referindo mais à parte do desktop. Vamos tentar deixar um tamanho ideal aqui, que apareça todo o conteúdo na primeira sessão em um tamanho fixo. Pode ser? Para não precisar ficar rolando a tela. Porque eu tô num PC grande, numa tela grande, e ainda tem que rolar a tela. Isso não pode acontecer.
> [imagem anexada]

#### 16. 20/11/2026 13:44

> Temos que entender que o mobile, ele tem uma configuração diferente. A gente abre, parece que a gente tá numa landing page que tem só uma parada ali de colocar o CEP, não parece o mapa. Eu acho que o mapa no mobile tem que ser o primeiro, entende? Como se o mapa ele fosse ali o principal, e ali mesmo vendo o mapa já consegui colocar o CEP, tudo fazendo na mesma sessão, entende? Pra gente realmente ter essa efetividade de conversão de uso. Entende? Então a gente tem que dar essa estratégia. Pensa em uma estratégia muito legal para que a pessoa entre e já seja efetivo o site, entende? Eu acho que o mapa tem que usar toda a largura da sessão, né? Não é para usar só uma parte da sessão. Tem muita borda também no mapa. Eu acho que a usabilidade do sistema no mobile tem que ser melhor.

#### 17. 21/11/2026 02:27

> Cara, olha isso. É muita informação, é muita coisa num lugar só. Tá percebendo que não é legal assim no telefone? É algo que tem que ser mais leve, é algo que a pessoa tem que ser mais prático. Consegue me entender? Tá com coisas muito grandes. Eu acho que tem que diminuir um pouco essa informação aí do dado offline também, né? Precisa dessa informação. Então, e além disso, resolva também essa questão da API também, por favor. Eu quero que seja em tempo real, até porque eu não trabalho na faculdade, então tem que estar em tempo real, tem que estar funcionando, entendeu?
> [imagem anexada]

*Pergunta do assistente (21/11/2026 02:28):* O site está em 'modo offline' porque a Vercel não tem banco de dados configurado (a API respondeu banco: nao_configurado) e a variável DATABASE_URL do Neon também não existe nesta máquina. Para ficar em tempo real eu preciso de um banco Neon. Você já tem um criado?  
*Resposta escolhida:* **Criar pela Vercel (Storage)**

#### 18. 21/11/2026 11:19

> Eu já criei o banco. Agora é só você fazer isso aí. Só você fazer a conexão. e já está conectado na vercel.
>
> [colou aqui o esquema SQL gerado pelo Neon, com cerca de 8 mil caracteres; omitido por ser só a estrutura padrão do banco]

*Pergunta do assistente (21/11/2026 11:20):* Boa notícia: o site já enxerga o banco (a API respondeu banco: ok). Mas o banco está vazio, então o site segue em modo offline. Para eu criar as tabelas e carregar os dados, esta máquina precisa da conexão (DATABASE_URL), que ainda não está aqui: o que você colou foi a estrutura do banco, não a conexão. Como prefere me passar?  
*Resposta escolhida:* **Colar a conexão no chat**

#### 19. 21/11/2026 11:22

> [endereço interno do Neon omitido]

#### 20. 21/11/2026 11:24

> [endereço interno do Neon omitido]

#### 21. 21/11/2026 11:26

> [conexão do banco (DATABASE_URL) omitida por segurança]

#### 22. 21/11/2026 12:22

> Eu quero que você verifique aí, por favor, porque estou verificando aqui no mapa. Tem alguns hospitais, alguns bichos de conhecimento que não estão na localização certa. Por exemplo, a UPA, ela tem aqui um endereço que está numa estação de BRT, não está na estação certa. Desculpa, não está no endereço onde ela está residida, entendeu?

*Pergunta do assistente (21/11/2026 12:24):* Conferi e o erro vem do próprio cadastro do Ministério da Saúde (CNES): o endereço escrito está certo, mas o ponto no mapa de algumas unidades foi cadastrado errado (ex.: UPA Ilha do Governador e UPA Magalhães Bastos aparecem no Centro do Rio). Nosso site copia esse ponto fielmente. Como você quer tratar?  
*Resposta escolhida:* **Corrigir pelo endereço (Recommended)**

#### 23. 21/11/2026 12:31

> Inclusive na Taquara também e em outros lugares também tá assim.

#### 24. 21/11/2026 16:36

> * Mapa para encontrar os lugares: muito escuro e com muitos icones banais, que afetam a usabilidade do sistema e o objetivo final.
> * icones de hospital que estão no lugar errado: ao inves de pegar na api oficial do governo, pegar também na api do maps, talves seja mais efetivo.. acredito que pode se usar a api do governo para pegar os estabelecimentos existentes e seus dados e a api do maps para localizar o locar exato do mapa. 
> * Zoom no mapa deve continuo, e não tendo os flashs para zoom in ou zoom out.
> * O modo padrao deve ser o claro, tendo a opção de modo escuro. Devemos entender que estamos conversando com um publico mais velho, que nao se limita apenas a isso.
> * Alem disso, o mapa em geral deve estar ocupando uma parte maior da seção no desktop, acredito que podemos fazer algo como fizemos no mobile, só que de uma forma muito mais eficaz, possibilitando o encontro dos lugares de forma fácil. 
> * botar opção de escolher bairro na pesquisa.

*Pergunta do assistente (21/11/2026 16:46):* Para achar o ponto exato de cada unidade no mapa, qual fonte de localização devo usar junto com o CNES (que continua dando a lista e os dados das unidades)?  
*Resposta escolhida:* **OpenStreetMap pelo nome (Recommended)**

#### 25. 21/11/2026 17:17

> me avisa quando a varredura terminar

#### 26. 21/11/2026 17:21

> Além disso, por favor, preciso que você verifique como está a situação aí da localização em tempo real da pessoa. Eu a testei aqui e tá dando uma localização que não é minha localização. E tipo assim, é muitos quilômetros de diferença, é um absurdo. Eu preciso que você realmente veja aí quais são os erros, o que está faltando para ter uma localização exata, o que está faltando para os pins estarem no lugar certo. Preciso que você seja excelente nisso e atue agora como um programador sênior e profissional em engenharia de computação.

#### 27. 21/11/2026 17:22

> Desculpa, meu amigo, tá dando certinho. Agora eu quero que você verifique como está a situação do andamento aí para correção dos pins

#### 28. 21/11/2026 17:23

> Cara, precisa que você resolva isso, porque tá com muitos erros e são muitos lugares, não é apenas da Taquara, são muitos lugares. Tá acontecendo alguma coisa aí que tá errando em tudo. Então não é só apenas um lugar ou outro.

*Pergunta do assistente (21/11/2026 17:24):* Medi as 3.038 unidades: em cerca de 40% delas o ponto do CNES fica a mais de 50 m da rua do endereço (você tem razão, é geral). O OpenStreetMap só tem o prédio desenhado para uma parte (10 a 20%); para o resto ele só sabe a rua. Como quer que eu resolva as unidades em que só dá para saber a rua?  
*Resposta escolhida:* **Google com chave (Recommended)**

#### 29. 26/11/2026 18:09

> Cara verifica se não tem uma outra solução no CS porque eu não quero ter gastos e mesmo se não tenha eu não quero ter esse trabalho entendeu vê na internet na Gringa melhor possível entendeu conseguindo ter o acesso à localização exata de cada hospital de cada UPA

#### 30. 27/11/2026 01:54

> Como assim licença? Eu não entendi.

#### 31. 27/11/2026 01:56

> Você já publicou por telefone também? Tem certeza? Você alterou lá no mapa? Você mexeu no mapa também? Sem ser nessas questões de back-end? Você já mexeu no design também, no mapa? Porque, cara, pra mim tá com o mesmo erro aqui. Já atualizei a página aqui, mas não tá alterando não.

#### 32. 27/11/2026 01:57

> Eu já te mandei essa informação na conversa.

#### 33. 27/11/2026 02:00

> Verifica, por favor, porque tem uma coisa que, por exemplo, quando eu pesquiso bairro, a lista que aparece pra mim não tá contendo todas as informações que estão no bairro. Ele tá pegando informações de lugares próximos ao bairro. Tá errado. A prioridade é colocar de acordo com as informações que tem no bairro, depois pegar as proximidades.

#### 34. 27/11/2026 02:09

> Eu tô verificando aqui e eu acho que as distâncias elas estão batendo, só que parece que tá em linha reta. Depois você me confirma isso. Quero que você me responda se os mapas, por exemplo, de unidades, de qualquer coisa, né? Ainda mais de questões de governo, assim, eles realmente fazem em linha reta ou eles calculam rotas para ver a distância certa.

#### 35. 27/11/2026 02:11

> Outra coisa muito esquisita, o endereço tá errado. Tem vários endereços aí que o PIN tá correto, na localização correta, mas o endereço tá errado. Por exemplo, a UPA da Taquara.

#### 36. 27/11/2026 02:27

> O Overture usa qual base?

#### 37. 27/11/2026 02:31

> Agora vamos mexer um pouco mais no design, tá? Quando eu seleciono o bairro, o teclado não abaixa, tá? E acho que por enquanto é isso. Eu tô vendo aqui se tem mais alguns erros.

#### 38. 27/11/2026 02:35

> E no iPhone, vamos considerar que tem aquela barra do Safari na parte inferior. Então a tela ela fica menor, ainda mais se for um iPhone pequeno. Então por que a gente não faz uma adaptação específica para telefones com tela pequena, para ficar com um design muito melhor? Atualmente está tudo muito apertado. Eu vou te mandar um print aqui.
> [imagem anexada]

#### 39. 27/11/2026 02:39

> Tá vendo que essa segunda tela que você tirou o print agora aqui, da lista e do mapa e tudo mais, quando você coloca o bairro, consegue perceber que ainda fica tudo muita coisa, não tá respirando.

#### 40. 27/11/2026 02:41

> Eu acho que a gente poderia colocar uma prioridade no aparecimento. Vamos focar nas clínicas da família e na UPA. Em todos os bairros, em tudo. Coloque isso como uma regra, né? Eu acho que na lista deve aparecer primeiro UPA, clínica da família, ou seja, tratamentos ali de, digamos que mais uma urgência, né? Hospitais, né? Enfim, eu acho que tudo isso.

#### 41. 27/11/2026 02:45

> no título da lista tem que ter uma mudança. Vamos colocar aí mais perto de você por ordem de prioridade ou algum nome assim que seja mais bonitinho, mas também não seja muito grande.

#### 42. 27/11/2026 02:47

> E também senti falta aqui de colocar o hospital, né? O hospital mais próximo também, mesmo que seja longe, tem que estar nessa lista, independentemente do lugar e bairro.

#### 43. 27/11/2026 02:49

> Tipo, por exemplo, o Recreio dos Bandeirantes. Se você pesquisar o Recreio dos Bandeirantes, você vai ver que só tá aparecendo várias UBS e coisas básicas. Não aparece aí a UPA mais próxima, não aparece o hospital mais próximo. Não tá legal assim, entendeu?

#### 44. 27/11/2026 02:50

> Eu acho que a gente poderia melhorar isso. Ao invés de a gente colocar uma lista, no momento que a pessoa colocar o bairro ou a localização próxima, perguntar o que ela está procurando. Aí a gente vai colocar uma lista não, é mais uma opção aí dela selecionar o que ela está procurando. E aí sim aparecer a lista, né? Mas também tem a opção aí dela conseguir ver tudo. Eu acho que fica algo melhor, né? E mais bonito também, se a gente conseguir fazer um design bom.

#### 45. 27/11/2026 02:57

> Porque eu coloquei aqui o hospital aqui quando eu coloquei a taquara. Não apareceu o Hospital Cardoso Fontes, pô. Por que não? Me fala por quê. Que, cara, o Hospital Cardoso Fontes é na freguesia, né? Mesmo sendo longe, cara, era pra estar aqui, tá ligado? Eu acho que esse limite aí não precisava ter tipo, acho que poderia pegar os bairros próximos também e colocar aqui, sabe? É importante isso. Porque o Hospital Cardoso Fontes, para as pessoas da Zona Oeste, ele é um dos grandes hospitais.

#### 46. 27/11/2026 02:57

> Porque eu coloquei aqui o hospital aqui quando eu coloquei a taquara. Não apareceu o Hospital Cardoso Fontes, pô. Por que não? Me fala por quê. Que, cara, o Hospital Cardoso Fontes é na freguesia, né? Mesmo sendo longe, cara, era pra estar aqui, tá ligado? Eu acho que esse limite aí não precisava ter tipo, acho que poderia pegar os bairros próximos também e colocar aqui, sabe? É importante isso. Porque o Hospital Cardoso Fontes, para as pessoas da Zona Oeste, ele é um dos grandes hospitais.
>
> Eu acho que isso não se limita somente a essa situação, mas em todo o Rio de Janeiro, entendeu? Em todo o mapa.

#### 47. 27/11/2026 03:04

> Uma outra questão também é que para eu ver tudo, eu tenho que acabar apertando no botão de ver tudo. Eu queria deslizar para cima e já aparecer tudo, entendeu? Com aquela animação linda de scroll, né? Não a animação, né? Mas aquele deslize assim, para quando a gente desliza para cima, já vinha as informações como se a gente estivesse puxando uma etiqueta, sabe? A gente puxa assim, já sobe automaticamente e já aparece o resto.

#### 48. 27/11/2026 03:13

> Por que você deixou aí hospitais e várias outras coisas que não atendem SUS? Aqui é sobre SUS. Cara, já são 3 da manhã, eu preciso dormir. Só então faça uma revisão geral aí na lista de todos os estabelecimentos aí que estão nesse mapa. Verifique aí aqueles que você disse que são hospitais gerais que não são, na verdade. O que realmente são UPA, o que realmente são Clínica da Família, UBS. Enfim, faça uma revisão geral, por favor. Boa noite.

#### 49. 30/11/2026 17:19

> Então, eu testei aqui. E, cara, assim, no computador, o endereço, quando a gente coloca ali pra ver unidades próximas a mim, não dá o endereço exato. Tá, então o ideal aqui é pedir a permissão sempre que eu apertar no botão, mas de uma forma correta, considerando que é importante. Imagina se a pessoa está pesquisando pelo computador e o endereço dela dá a mais de 5 km de distância da casa, entendeu? Não pode acontecer assim.

#### 50. 30/11/2026 17:25

> Então vamos tirar essa funcionalidade do computador.

#### 51. 30/11/2026 18:33

> Perfeito, cara. Acho que tá pronto, né? Não falta mais nada. Eu acho que é isso. Eu vou te mandar aqui qual que é o comando do trabalho que o professor deu pra gente. E aí você vai fazer agora esses arquivos anexos, né? O que tem que ser feito, aí você vai fazer já. E vai me mandar.
>
>
> Em duplas, vocês vão criar um sistema web de saúde que usa dados abertos do governo brasileiro e grava esses dados em um banco de dados. Para isso, sigam esta orientação geral:
>
>  da lista e leiam a descrição dele. Cada sistema só pode ser escolhido por uma dupla.
>  Abram a documentação oficial, façam uma requisição real e guardem uma amostra da resposta para usar como plano B.
>  com no mínimo 3 tabelas relacionadas, guardando só dados públicos e agregados. Se precisarem, populem o banco com dados de teste inventados, sempre marcados e sinalizados na tela, e depois usem dados reais.
>  (Google AI Studio ou Antigravity), usando o prompt-base e o prompt do MVP do seu sistema. Trabalhem em etapas pequenas, testem cada uma e façam commits no GitHub.
>  fonte e data em toda tela, tratamento de carregando, vazio e erro, interface acessível e em português, sem dado pessoal e sem chaves no código.
>  link público, código no GitHub e README com fontes, esquema do banco, como rodar, limitações e os prompts usados.
>
>
> Inclusive ele não me falou aqui, né? Mas também eu tenho que fazer um vídeo de 5 minutos explicando, junto com o Gabriel, que é do meu grupo. Então também já faço um roteiro de vídeo de 5 minutos, considerando que eu vou apresentar a tela do site. Vai ter a minha webcam, a webcam do Gabriel, e a gente vai estar apresentando o site.

#### 52. 30/11/2026 18:34

> [imagem anexada]

#### 53. 30/11/2026 18:39

> Não, cara, tira do GitHub essas coisas que são tipo internas. Tipo, eu tô me referindo ao vídeo de até 5 minutos. Tira essa informação daí, me manda por aqui. Pode me mandar em PDF.

#### 54. 30/11/2026 18:40

> Além disso, está continuando o mesmo erro de o PIN e tal estar num local diferente. Por exemplo, na UPA da Cidade de Deus. Eu só tô te dando um exemplo, mas quer dizer que talvez nos milhares de exemplos que existem no Rio de Janeiro todo, grande parte pode estar assim, entendeu? Então, a gente tem que ver uma solução definitiva para isso. Pensa em uma parada que pode ser feito. Não sei, talvez um script de busca no Google. E ver o endereço e colocar o endereço no mapa, sei lá, ver alguma forma leve de fazer, né? Porque talvez a API realmente esteja ruim. Porque, cara, a API era pra estar com os endereços certos, né? Então, eu não sei o que tá acontecendo.

#### 55. 30/11/2026 18:56

> Cara, o problema é que eu tô com medo de perder ponto fazendo essas alterações, pelo fato da própria API tá errada.

*Pergunta do assistente (30/11/2026 18:57):* , e um erro na fonte oficial, achado e documentado, costuma contar a favor. Como você quer deixar?  
*Resposta escolhida:* **Manter e explicar (Recommended)**

#### 56. 30/11/2026 18:58

> Cara, você falou que tem mais de tem mais de mil lugares onde o endereço talvez não esteja no lugar correto. Isso é muita coisa, cara. Isso é muita coisa. Não pode ser assim. Tem que estar no local exato, entendeu?

#### 57. 30/11/2026 19:08

> Mas a minha questão é o seguinte. Tá, mas basicamente todas essas milhares aí estão erradas? E ainda, como que vai estar a situação dessa API? Será que não tem nenhuma outra API que seja melhor que essa? Mais atualizada? Será que o governo não fez uma nova? Complicado, né? Eu acho que não. Mas qual que seria a sua solução para fazer isso? Manter esses aí errados mesmo? É algo que não está no nosso alcance? Ou a gente deixa isso certo? Porque o professor, ele talvez, não sei se ele vai perguntar sobre isso, né? Mas, enfim, é difícil, né?

#### 58. 30/11/2026 19:14

> Pode ser. Mas, tipo assim, o que você fez, na verdade, pra arrumar isso? Você fez alguma coisa ou é o que a gente já tinha feito antes?

#### 59. 30/11/2026 19:21

> Você falou que baixou, né? Mas no dever do professor ele tá falando sobre a API, não tá?

#### 60. 01/12/2026 13:40

> Se você perceber, lá no comando do professor também pede para a gente colocar no red.me todos os prompts que eu usei aqui para você. Então acho que você tem um contexto aqui, né, que você conseguiria acessar todos esses prompts, né? Ou senão eu copio aqui tudo que eu escrevi para você e te mando novamente.

</details>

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
docs/                 enunciado e histórico de cada pedido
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

## Licença e uso pelo poder público

O código é aberto, sob a [licença MIT](LICENSE): qualquer órgão público, universidade ou pessoa pode usar, copiar, adaptar e publicar **sem custo e sem pedir autorização**, mantendo o aviso de licença. Os dados vêm de fontes públicas, e cada uma tem a própria licença (ver "Créditos dos dados").

## Créditos dos dados

CNES/DATASUS – Ministério da Saúde; IBGE; ViaCEP; BrasilAPI; © colaboradores do OpenStreetMap (ODbL); OpenMapTiles; OpenFreeMap; Overture Maps Foundation.
