# CLAUDE.md – Bússola SUS (sistema nº 5, recorte: estado do Rio de Janeiro)

Leia este arquivo inteiro antes de qualquer coisa. Ele basta sozinho; o enunciado completo está em `docs/atividade.pdf` (seções 3, Bloco Comum, Prompt de Dados de Teste e sistema 5). O plano aprovado e o histórico de pedidos estão em `docs/prompts.md`.

## O que é
App web em português (pt-BR), mobile first e acessível, que ajuda o cidadão a descobrir **qual unidade do SUS procurar** (UBS, UPA, hospital, CAPS, maternidade) e **onde ela fica** no estado do RJ, a partir do CNES em dados abertos e do IBGE. Não diagnostica, não agenda, não avalia unidades.

## Stack (um único projeto na Vercel)
- Front: React + Vite + TypeScript, Tailwind, Motion (Framer Motion), React Leaflet + mapa-base vetorial OpenFreeMap (dados do OpenStreetMap) desenhado com MapLibre GL 4.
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
- **Só rede do SUS** (exigência do usuário): a carga só grava unidade pública (natureza jurídica 1xxx) ou privada/filantrópica com `CO_AMBULATORIAL_SUS = SIM` (conveniada). Privado sem SUS é descartado na carga (1.088 em 18/11/2026). Também sai a unidade pública de **acesso fechado** (militares, polícia, bombeiros, presídios, HGeRJ: `acessoRestrito` em `scripts/lib/normalizar.ts`) e cadastro que não é porta de atendimento (`foraDoMapa`: Sala Lilás, vigilância, coordenação, farmácia, NASF, laboratório); 64 no total em 27/11/2026, ficam 2.974 unidades. Nunca mostrar estabelecimento particular sem SUS. O campo `CO_AMBULATORIAL_SUS` não serve para filtrar nem ordenar: marca "NÃO" em muitos CAPS e UBS municipais. Rótulos na lista: hospital geral 24 h / geral / especializado (`nivelDoTipo` em `server/unidades.ts`, também pelo nome: dermatologia, infectologia, retaguarda...) e UBS dividida em clínica da família / centro de saúde / posto pelo nome.
- Não existe lista de serviços no arquivo: "serviço" = indicadores `ST_*`, `CO_AMBULATORIAL_SUS` e turno.
- IBGE (nível A): Localidades `/api/v1/localidades/estados/33/municipios`; centroides `/api/v3/malhas/estados/33/metadados?intrarregiao=municipio`; população Censo 2022 `/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[N3[33]]`.
- **Pins (CNEFE do IBGE primeiro, oficial):** `npm run carga:cnefe` baixa o CNEFE do Censo 2022 (`.../Arquivos_CNEFE/CSV/UF/33_RJ.zip`, 340 MB, fica em `data/bruto/cnefe/`) e separa os 15.402 estabelecimentos de saúde (espécie 5) com endereço e coordenada medida em campo. `scripts/lib/cnefe.ts` casa pela mesma rua (uma letra de tolerância), mesmo número (±10) e nome de saúde compatível com o tipo (recusa particular, consultório, laboratório, secretaria...); sem número só se único na rua e no mesmo lugar; com número que não bate, só com nome próprio em comum. Em 30/11/2026: 1.068 CNEFE (`localizacao_origem='cnefe'`), 242 Overture, 31 OSM, 105 endereço, 1.528 CNES. Depois, **Overture Maps:** `npm run carga:overture` baixa da Overture Maps Places (bucket S3 público, sem chave; DuckDB; aqui com `env -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY DUCKDB_EXT_DIR=<pasta com httpfs/spatial baixados por https>`) os 29 mil lugares de saúde do RJ para `data/geocode/overture_rj.json`. A `carga:conferir` põe o pin no prédio da Overture quando nome (sem palavras do bairro/município, dos dois lados, sem conflito de número I/II/III) ou tipo + mesma rua (+ número ±100) batem, e, se ficar a mais de 2 km do CNES, só com prova do bairro; > 50 m move (`localizacao_origem='overture'`). Em 26/11/2026: 446 Overture, 53 OSM, 163 endereço. Depois o pin pelo OpenStreetMap: o ponto do CNES está errado em parte das unidades (endereço certo). `npm run carga:conferir` confere pelo OpenStreetMap/Nominatim (apoio, não governamental, declarar; cache versionado em `data/geocode/nominatim.json`): perto do endereço (≤ 1 km) mantém; longe só move se o endereço achado ficar no bairro do cadastro (regra em `scripts/lib/conferencia.ts`). Em 21/11/2026: 1.821 confirmados, 235 movidos (`localizacao_origem='endereco'`, original em `lat_cnes/lon_cnes`), 209 duvidosos e 773 não encontrados ficam no CNES. Nunca mover pin sem a prova do bairro (ruas de mesmo nome estragam pin certo). "Como chegar" usa o endereço escrito (`src/util/rota.ts`).
- CEP (apoio, não governamental, declarar): o ponto vem do Nominatim (`server/cep.ts`), porque a BrasilAPI devolve o mesmo ponto (centro) para todo CEP do Rio. BrasilAPI `/api/cep/v2/{cep}` (só rua/bairro) e ViaCEP `/ws/{cep}/json/` (sem coordenadas; CEP inexistente = 200 com `{"erro":"true"}`).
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
- Deploy: a produção da Vercel (`https://2caw-sistema-saude.vercel.app`) segue o `main`. O usuário autorizou enviar para o `main` ao fim de cada etapa (`git push origin HEAD:main`, sempre fast-forward) além do branch de trabalho. Depois, testar o link com curl.

## Notas da máquina de desenvolvimento
- O `fetch` do Node só passa pelo proxy desta máquina com `NODE_USE_ENV_PROXY=1` (já está nos scripts `carga:*`).
- Postgres local: `service postgresql start`; banco `bussola`, usuário/senha `postgres`/`postgres`; `.env` com `DATABASE_URL` local.
- Ordem da carga: `npm run db:migrar` → `npm run carga:ibge` (grava também a malha dos municípios; rodar de novo depois de aplicar a migration 003 em qualquer banco, inclusive no Neon) → `npm run carga:cnes -- --baixar` → `npm run carga:conferir` (pins pelo endereço; `-- --simular --listar` só mostra) → `npm run amostras:gerar` (atualiza o plano B do resumo e do mapa). Dados de teste: `npm run seed:teste` / `npm run seed:limpar`.
- **Produção (Neon, carregado em 21/11/2026):** esta máquina não alcança a porta 5432 do Neon, só HTTPS. Para atualizar a produção: carregar o banco local e rodar `NEON_URL='postgresql://…' npm run neon:copiar` (copia só dados reais, numa transação). A conexão vem do usuário e nunca é gravada em arquivo. Dados de teste nunca vão para o Neon.
- Regra de busca única em `shared/texto.ts` (`nomeBusca`): usar sempre essa, no back e no front.
- Os testes que usam o banco local rodam um arquivo por vez (`vitest.config.ts`).

## Onde está o design system (v3, "guia de bolso ilustrado", escolhido pelo usuário)
- O usuário rejeitou a v1 (minimalista e crua) e a v2 (palco escuro, aurora, vidro, texto em degradê: "cara de IA"). Quer leve e claro, mas rico em detalhe, com cara de feito à mão e animação com função.
- Papel e tinta: fundo papel `#FBF8F2`, papel-2 `#F3EEE4`, tinta `#14283A`, rótulos em itálico coral `#B24A24`, âmbar `#E8A33D` só decorativo. Escuro: "papel à noite" (`#141A21`), sem neon. Tokens em `src/index.css`; `tests/design.test.ts` falha se um par sair do AA.
- Tipografia: Fraunces Variable (títulos, eixos SOFT/opsz) e Plus Jakarta Sans (texto), via @fontsource.
- Peças: `.impresso` (borda de tinta + sombra sólida deslocada), `.fita` (fita adesiva), `.rota-tracejada` (separador), `.sobretitulo` (itálico coral), filtro SVG `#mao` (traço levemente irregular, definido em `Layout.tsx`).
- **Regra de design (usuário): no computador, a primeira seção de cada tela cabe inteira na altura da tela, sem rolar.** Usar `useAlturaDaTela` (`src/ganchos/`) e conteúdo que se ajusta (mapa com `lg:h-full`, painéis sobre o mapa em vez de empilhar). Conferir em 1920×944, 1440×900, 1366×768 e 1280×720.
- **No celular o mapa é a tela** (usuário): abaixo de 1024 px a primeira seção é o mapa de borda a borda na altura visível (`MapaUnidades modo="app"`), com a busca (município ou CEP) e os filtros flutuando no topo e uma folha de baixo (`FolhaConvite` → "Mais perto" → ficha). Nada de landing page com título grande antes do mapa. A folha aparece já no primeiro instante, antes de o código do mapa chegar. Lighthouse celular de desempenho fica em 64–72 na simulação de rede lenta (o maior elemento é um bloco do mapa); acessibilidade 100.
- **"O que você procura?"** (usuário): depois de escolher bairro, CEP ou localização, a folha/painel pergunta o tipo (`src/componentes/EscolhaTipo.tsx`: UPA, clínica da família, hospital, maternidade, CAPS, policlínica, cada um com a distância da mais perto) e só então mostra a lista; "Ver tudo, por prioridade" mostra todos; "trocar" volta à pergunta.
- **Localização do aparelho só no celular** (usuário): no computador (≥ 1024 px) não há "perto de mim" (sem GPS, erra por km); o painel pede CEP, bairro ou município. No celular: cada toque pede de novo (`maximumAge: 0`) e espera até 6 s pela leitura mais precisa (`watchPosition`, `src/ganchos/useLocalizacao.ts`). Erro acima de 300 m (`src/util/localizacao.ts`): círculo de precisão no mapa, aviso "Sua localização veio aproximada" e o pin "Você está aqui" pode ser arrastado até a casa (vira "Ponto que você marcou"). Tudo no navegador.
- **Puxar a folha** (usuário): no celular, deslizar a folha para cima abre a lista inteira acompanhando o dedo (como puxar uma etiqueta) e para baixo fecha; "Ver todas" continua como alternativa. A lista fica montada inteira e só a altura muda; `touch-action: none` e `user-select: none` na folha (senão o navegador cancela o arrasto).
- **Prioridade nas listas** (usuário, regra para todas as listas): primeiro as unidades do bairro (quando a busca é por bairro); dentro de cada grupo, UPA → clínica da família/UBS → hospital → maternidade → policlínica → CAPS, e depois a distância (`src/util/prioridade.ts`). Hospital: geral 24 h (turno contínuo no CNES) → geral → especializado; sem SUS ambulatorial (militares) por último (`nivel` no ponto do mapa). Tipo escolhido: todas daquele tipo até 20 km (mín. 8, máx. 25). "Ver tudo": as 2 UPAs e os 3 hospitais gerais 24 h mais perto sempre entram. A UPA e o hospital mais perto sempre entram na lista, mesmo longe, e aparece mesmo com a lista fechada ("· o mais perto"). As unidades da lista são escolhidas pela distância e só então ordenadas pela prioridade.
- **Filtros são de escolha direta** (usuário): tocar num tipo mostra só ele; "Todas" volta. Nunca filtros em que a pessoa precisa desmarcar vários para sobrar um.
- No mapa, a rodinha do mouse dá zoom (não rola a página). **Zoom contínuo** (usuário): `zoomSnap={0}` + `src/componentes/mapa/zoomSuave.ts`; nada de zoom aos saltos nem blocos piscando.
- **Tema claro é o padrão** (usuário: público mais velho). Escuro só por escolha no botão (salva em `bussola-tema`); não seguir `prefers-color-scheme`.
- **Mapa-base limpo** (usuário achou o anterior escuro e cheio de ícones): OpenFreeMap `positron` (claro, sem ícones de comércio); no escuro `fiord`. Sem chave. CARTO não serve (exige chave). MapLibre GL fica na versão 4 (a 6 quebra o "worker" no Vite) e é importado sob demanda dentro de `CamadaBase`; sem WebGL cai para os blocos do OpenStreetMap.
- **No computador o mapa também é a seção** (usuário): acima de 1024 px a primeira seção é o mapa de ponta a ponta (`MapaUnidades modo="painel"`) com um painel à esquerda (título, busca, filtros, "Mais perto"/ficha). O painel não pode rolar em 1280×720.
- **Busca por bairro** (usuário): `/api/bairros` (bairro do cadastro do CNES, ponto = média das unidades; plano B `data/amostra/bairros_rj.json`); `BuscaMunicipio` sugere municípios e bairros.
- **Cartões sem rolagem interna** (usuário): a ficha da unidade e qualquer cartão devem mostrar tudo de uma vez, com letra compacta (13 px no corpo, rótulos de 10,5 px), no celular e no computador. Nada de fonte grande que force scroll dentro do cartão.
- Proibido voltar a: fundo escuro como palco, aurora/blur, vidro, texto em degradê, brilho neon.
- Tela inicial: mapa de verdade (Leaflet + OpenStreetMap, `src/componentes/MapaUnidades.tsx`) já na primeira tela, ao lado da busca (pedido do usuário: zoom, clicar em cada unidade e ver a ficha). Pontos agrupados com `leaflet.markercluster`, pins com a forma de cada tipo, ficha com endereço, CEP, telefone, horário, serviços e "como chegar"; lista das unidades da área como alternativa acessível. Dados de `/api/unidades/mapa` (compacto) e `/api/unidades/:cnes` (ficha); plano B em `data/amostra/unidades_rj.json`. Tem tela cheia, "minha localização" (só no navegador), CEP (`/api/cep/:cep`), lista "Mais perto" com distância, contorno do município (`/api/municipios/:id/contorno`) e filtro "só quem atende SUS" (padrão ligado). O bloco do mapa usa `isolate` (senão o Leaflet passa por cima da abertura e do cabeçalho). O mapa só monta quando o navegador fica livre (requestIdleCallback) para não atrasar a primeira pintura. `MapaEstado.tsx` (contornos do IBGE) fica para a página de vazios.
- Componentes em `src/componentes/` (Logo e Norte em traço de tinta, Ilustracoes em traço, MapaEstado, BuscaMunicipio, FaixaUrgencia como carimbo, Layout). Vitrine em `/design`. Verificação visual: build + `vite preview` + Playwright com axe-core.
