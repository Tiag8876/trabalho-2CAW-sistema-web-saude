# CLAUDE.md – Bússola SUS (sistema nº 5, recorte: estado do Rio de Janeiro)

Leia este arquivo inteiro antes de qualquer coisa. Ele basta sozinho; o enunciado completo está em `docs/atividade.pdf` (seções 3, Bloco Comum, Prompt de Dados de Teste e sistema 5). O plano aprovado e o histórico de pedidos estão em `docs/prompts.md`.

## O que é
App web em português (pt-BR), mobile first e acessível, que ajuda o cidadão a descobrir **qual unidade do SUS procurar** (UBS, UPA, hospital, CAPS, maternidade) e **onde ela fica** no estado do RJ, a partir do CNES em dados abertos e do IBGE. Não diagnostica, não agenda, não avalia unidades.

## Stack (um único projeto na Vercel)
- Front: React + Vite + TypeScript, Tailwind, Motion (Framer Motion), React Leaflet + OpenStreetMap.
- Back: Express em `api/index.ts`, exportado como default (formato aceito pela Vercel). `express.static()` não funciona na Vercel: estáticos saem do build do Vite (`dist/`). `vercel.json` só faz o roteamento `/api/*` → função e o resto → `index.html`.
- Banco: PostgreSQL. Desenvolvimento: Postgres 16 local (`service postgresql start`). Produção: Neon via `DATABASE_URL`. Migrations SQL numeradas em `db/migrations/`, aplicadas por `npm run db:migrar`.
- Carga (CNES e IBGE): scripts de linha de comando em `scripts/`, rodados na máquina de desenvolvimento, **nunca** dentro de função da Vercel. O CSV bruto fica em `data/bruto/` (no `.gitignore`, nunca vai para o GitHub).
- O front lê **só** da `/api`. Chaves só em variável de ambiente; `.env.example` versionado, `.env` ignorado.
- Testes: Vitest. Navegador headless: Playwright já instalado (não reinstalar).

## Adaptações em relação ao PDF (registrar no README)
Antigravity/AI Studio → Claude Code na web. SQLite → PostgreSQL (Neon). Script Python → scripts Node/TypeScript (uma linguagem só). Cloud Run → Vercel.

## Dados (fatos verificados em 18/11/2026)
- CNES: `https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip` (nível C). CSV `;`, UTF-8 com alguns bytes inválidos (decodificar com substituição). `CO_IBGE` tem 6 dígitos (casar com os 6 primeiros do código IBGE de 7). Ativo = `CO_MOTIVO_DESAB` vazio. Coordenadas em `NU_LATITUDE`/`NU_LONGITUDE`.
- Tipos carregados (`TP_UNIDADE`): 1 posto, 2 UBS, 4 policlínica, 5 hospital geral, 7 hospital especializado, 15 unidade mista, 20/21 pronto-socorro, 70 CAPS, 73 pronto atendimento (UPA). Maternidade **não é tipo no CNES**: hospital (5/7) com `ST_CENTRO_OBSTETRICO=1` ou "MATERN" no nome.
- Não existe lista de serviços no arquivo: "serviço" = indicadores `ST_*`, `CO_AMBULATORIAL_SUS` e turno.
- IBGE (nível A): Localidades `/api/v1/localidades/estados/33/municipios`; centroides `/api/v3/malhas/estados/33/metadados?intrarregiao=municipio`; população Censo 2022 `/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[N3[33]]`.
- CEP (apoio, não governamental, declarar): BrasilAPI `/api/cep/v2/{cep}` (tem coordenadas) e ViaCEP `/ws/{cep}/json/` (sem coordenadas; CEP inexistente = 200 com `{"erro":"true"}`).
- Não invente endpoint, coluna nem dado. Se algo falhar, pare e avise.

## Privacidade (LGPD) – inegociável
- Só dados públicos e agregados. A carga **descarta** razão social, CNPJ, e-mail e não carrega consultórios isolados (22), clínicas (36), SADT (39) nem farmácias (43).
- Sem login, sem cookies de rastreio, sem analytics.
- Localização do aparelho é processada só no navegador (distância calculada no cliente).
- Chatbot: nada digitado sai do navegador; aviso "Não digite nome, CPF ou dados pessoais."

## Plano B
- Amostras reais em `data/amostra/` (ver `data/amostra/README.md`). Se o banco falhar, a API responde com a amostra e `modo: "offline"`; o front mostra "Dados de <data> (modo offline)".

## Toda tela tem
- "Fonte: <nome>, atualizado em <data>".
- Rodapé fixo: "Informativo. Não substitui atendimento de saúde. Emergência: SAMU 192."
- Selo: "Projeto acadêmico. Não é um serviço oficial do SUS ou do Ministério da Saúde."
- Estados de carregando, vazio e erro.
- Se houver linhas `is_teste`: aviso "Dados de teste, não são reais". A API só devolve teste com `?teste=1` e então responde `contem_dados_teste: true`; o front mostra o aviso sempre que esse campo vier verdadeiro.

## Identidade visual
- Logotipo próprio em SVG: rosa dos ventos de 8 pontas com agulha âmbar. Proibido usar/imitar marca do SUS, Ministério da Saúde, gov.br, Zé Gotinha ou cruz vermelha sobre branco.
- Paleta (AA verificado): fundo `#F6FAFB`, texto `#0F2233`, texto secundário `#46586A`, marinho `#0B3C5D`, azul ação `#1B6CA8`, verde `#1E7F5C`, agulha âmbar `#F2A541` (só decorativo ou com texto marinho), urgência `#B93A0E`. Escuro: fundo `#0B1A24`, cartão `#132836`, texto `#E6F0F5`, secundário `#A9BCC9`, azul `#6FB8E8`, verde `#5FD3A4`.
- Tipografia: Bricolage Grotesque (títulos) e Plus Jakarta Sans (texto), via npm (@fontsource-variable, sem Google Fonts). Corpo ≥ 16 px.
- Tokens: espaço 4/8/12/16/24/32/48; raio 8/14/999; toque ≥ 44 px; foco com anel de 3 px.
- Pins diferenciados por forma, não só por cor: UBS círculo, UPA losango, hospital quadrado, CAPS hexágono, maternidade gota.
- Animações em SVG + Motion/CSS feitas em código. `prefers-reduced-motion` → versões estáticas. Nada pisca; animação nunca bloqueia o uso.
- Orçamento: JS inicial ≤ 110 KB gzip; mapa, chatbot e Motion carregados sob demanda. Lighthouse celular ≥ 90 em desempenho e acessibilidade. Busca por município < 2 s.

## Mascote "Norte"
Bussolinha redonda com rosto, agulha âmbar como topete, SVG com partes animáveis. Estados: parado (respira/pisca), pensando (loading), feliz (resultado), preocupado (erro/vazio), alerta (sempre junto do SAMU 192). Texto alternativo em todos. Aparece no chat, vazio/erro e abertura, sem poluir.

## Chatbot do Norte (sem IA)
- 100% no navegador. Roteiro em `content/chatbot.json`; motor em `src/chatbot/`. Mesmas regras de `content/orientacao.json` do questionário.
- Ordem: urgência (SAMU 192 em destaque, interrompe o fluxo) → sofrimento emocional (CAPS mais próximo + CVV 188) → intenções → "não entendi" com botões e caminho para o questionário.
- Nunca diagnostica nem sugere remédio, e diz isso quando perguntado. FAQ só com fonte oficial citada.
- aria-live nas mensagens, teclado, botão grande de abrir/fechar. Testes para cada intenção, urgência e fallback.

## Como trabalhar
- Etapas pequenas, na ordem do plano (`docs/prompts.md`). Ao fim de cada etapa: testar aqui (servidor, curl, Vitest, headless), commit, push, resumo curto do que olhar na prévia da Vercel e **parar esperando OK**.
- Explicar cada arquivo novo em 2 linhas, em linguagem de estudante.
- Registrar em `docs/prompts.md` cada pedido do usuário e o que precisou ser corrigido.
- Branch de trabalho: `claude/adoring-fermat-sbo32i`.
- Commits pequenos, em português, formato `tipo: descrição` com tipos `feat`, `fix`, `docs`, `dados`, `teste`, `estilo`, `chore`.
- O usuário não roda nada localmente e não temos acesso à conta Vercel: passar passo a passo exato quando ele precisar clicar.

## Notas da máquina de desenvolvimento
- O `fetch` do Node só passa pelo proxy desta máquina com `NODE_USE_ENV_PROXY=1` (já está nos scripts `carga:*`).
- Postgres local: `service postgresql start`; banco `bussola`, usuário/senha `postgres`/`postgres`; `.env` com `DATABASE_URL` local.
- Ordem da carga: `npm run db:migrar` → `npm run carga:ibge` (grava também a malha dos municípios; rodar de novo depois de aplicar a migration 003 em qualquer banco, inclusive no Neon) → `npm run carga:cnes -- --baixar` → `npm run amostras:gerar` (atualiza o plano B do resumo e do mapa). Dados de teste: `npm run seed:teste` / `npm run seed:limpar`.
- Regra de busca única em `shared/texto.ts` (`nomeBusca`): usar sempre essa, no back e no front.
- Os testes que usam o banco local rodam um arquivo por vez (`vitest.config.ts`).

## Onde está o design system (etapa 4, refeita a pedido do usuário)
- Conceito: "carta náutica viva". Palco escuro da marca (classe `.palco`: degradê de oceano noturno) no cabeçalho, na abertura da tela inicial, no mapa e no rodapé; seções claras entre eles. Textura de grão (`.grao`), vidro (`.vidro`), aurora, estrelas, rosa dos ventos gigante, litoral com morros e ondas (`src/componentes/Cenario.tsx`). O usuário rejeitou a versão minimalista: o visual precisa ser rico, ilustrado e com movimento.
- Sobre o palco, usar os tokens `text-texto-noite` / `text-texto-noite-sec` e `--c-norte-traco: #8fc4e8` (braços do Norte claros).
- Tokens em `src/index.css` (variáveis `--c-*`, trocadas por `[data-tema='escuro']`); variante Tailwind `escuro:`. Nunca usar cor fixa em texto: usar os tokens (`text-texto`, `text-azul-texto`, `bg-superficie`...). `tests/design.test.ts` falha se um par de cor sair do AA.
- Componentes em `src/componentes/` (Logo, Norte, Botao, Chip, Cartao, IconeCategoria, Carregando, Esqueleto, Estados, FaixaUrgencia, Avisos, Abertura, Layout). Categorias e formas dos pins em `src/dominio/categorias.ts`.
- Animações base são CSS puro (`src/index.css`); Motion entra só nas etapas seguintes, carregado sob demanda.
- Ilustrações próprias das portas do SUS em `src/componentes/Ilustracoes.tsx`; mapa do estado aceso em `src/componentes/MapaEstado.tsx` (lazy, dados de `/api/panorama`); números de `/api/resumo` com `Contador`; revelação ao rolar com `data-revelar` + `useRevelar`.
- Vitrine em `/design` (lazy). Verificação visual: build + `vite preview` + Playwright com axe-core (não usar `networkidle` no modo dev do Vite).
