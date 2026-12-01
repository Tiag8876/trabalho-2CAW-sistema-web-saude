# Registro de prompts e correções

Cada pedido feito ao Claude Code (na web) e o que precisou ser corrigido no caminho.

## 1. Pedido inicial (18/11/2026)
**Pedido (resumo):** construir do zero o sistema nº 5, Bússola SUS, recorte estado do RJ. Antes de tudo: mover o PDF para `docs/`, ler o enunciado, criar `CLAUDE.md`, testar cada fonte com curl (CNES, IBGE Localidades, IBGE SIDRA, ViaCEP/BrasilAPI), salvar amostras em `data/amostra/`, fazer a avaliação de viabilidade e apresentar o plano. Stack: React + Vite + TS + Tailwind + Motion + React Leaflet, Express em `/api`, PostgreSQL (local e Neon), tudo na Vercel. Design próprio com logotipo de bússola, mascote "Norte" e chatbot sem IA. 12 etapas, parando ao fim de cada uma.

**O que aconteceu / correções:**
- A rede da máquina bloqueava quase todos os domínios (403 no proxy). O usuário liberou manualmente a lista de domínios; os testes foram refeitos e todos responderam 200.
- O arquivo `cnes_estabelecimentos.zip` usado primeiro era antigo (11/06/2025). O portal aponta para `cnes_estabelecimentos_csv.zip`, atualizado em 18/11/2026; passamos a usar esse.
- O CSV tem bytes que não são UTF-8 válidos; a leitura precisa usar substituição de caracteres.
- Descobertas que mudaram o plano: o CNES não tem tipo "maternidade" (é derivado do centro obstétrico), não tem lista de serviços (usamos os indicadores `ST_*`), e traz dados que podem identificar pessoas (razão social, CNPJ, e-mail, consultórios em nome de pessoa física), que a carga descarta.
- A API do CNES às vezes derruba a conexão; o script usa `--retry`.
- `DATABASE_URL` não estava no ambiente da sessão (pendente para a etapa 12).
- Plano aprovado pelo usuário.

## Plano aprovado (etapas)
0. Organização inicial, `CLAUDE.md`, amostras.
1. Estrutura do projeto e deploy mínimo na Vercel.
2. Carga do CNES, IBGE e banco.
3. Seed de dados de teste (`is_teste`).
4. Identidade visual, design system, mascote e animações base.
5. Busca por município/CEP e "usar minha localização".
6. Questionário (`content/orientacao.json`).
7. Resultado em lista e mapa, filtros, "como chegar".
8. Chatbot do Norte.
9. Vazios assistenciais.
10. Desafio extra: unidade mais próxima por bairro e ranking.
11. Acessibilidade, estados, "Sobre os dados", polimento, orçamento de peso.
12. Carga final no Neon e README.

## 2. Etapa 1 – estrutura e deploy mínimo (18/11/2026)
**Pedido:** estrutura do projeto e deploy mínimo na Vercel para ter link de prévia.

**O que foi feito / correções:**
- Documentação atual da Vercel conferida: Express é detectado sem configuração, mas `express.static()` é ignorado; os estáticos precisam sair do build do Vite. Por isso o Express fica em `api/index.ts` e o `vercel.json` só tem duas regras de roteamento.
- Build da Vercel simulado aqui com `vercel build` (sem login) e a função gerada foi executada e testada com sucesso antes de pedir o deploy.

## 3. Link da Vercel e etapa 2 – banco e carga (18/11/2026)
**Pedido:** usuário enviou `https://2caw-sistema-saude.vercel.app`; seguir para a etapa 2.

**O que aconteceu / correções:**
- O link respondia 404 em todas as rotas: a Vercel publica o `main`, que só tinha o PDF. Combinado: o usuário troca o branch de produção (Settings → Environments → Production → Branch Tracking) para `claude/adoring-fermat-sbo32i`.
- O `fetch` do Node não usava o proxy da máquina ("fetch failed"); resolvido com `NODE_USE_ENV_PROXY=1` nos scripts de carga.
- A caixa de coordenadas válidas do RJ foi ajustada; 3 unidades ficaram "sem localização no mapa" porque o CNES traz coordenadas no mar (latitude de −23,8 a −24,0). Elas continuam na lista.
- Resultado: 92 municípios (16.055.174 habitantes no Censo 2022) e 4.126 unidades (2.250 UBS, 1.023 policlínicas, 470 hospitais, 209 CAPS, 174 UPA/pronto-socorro, 164 maternidades pela regra derivada).

## 4. Retomada e etapa 3 – dados de teste (20/11/2026)
**Pedido:** "Pode voltar ao trabalho. Seja excelente e sempre, quando acabar uma tarefa, revise o que você fez para verificar se está excelente mesmo."

**O que aconteceu / correções:**
- O link de produção continuava em 404. O status do commit no GitHub mostrou que a Vercel publicou o branch com sucesso, mas como **prévia**: a produção ainda está no `main`, e a troca de branch só vale a partir do próximo push.
- Revisão da etapa 2 achou 3 problemas, corrigidos no commit `fix:`: regra de busca duplicada (a cópia da API não tirava o caractere de byte inválido), data errada na carga offline do IBGE (gravava a data do dia, não a da amostra) e espera de 8 s pelo banco antes do plano B (agora 4 s). Também a consulta da data do IBGE passou a filtrar `is_teste`.
- Nova tabela `contagens_carga` para guardar o histórico pedido no Bloco Comum (a carga real do CNES grava uma contagem por município e categoria).
- Na primeira versão do seed, o município "Lotado" ficava sem bairros e 46 das 66 unidades saíam sem bairro; a ordem de distribuição foi corrigida (agora 11, de propósito).
- O plano falava em 50 unidades e 30 bairros; o resultado final é 66 unidades (para caber o caso "valor muito alto" sem esvaziar os outros municípios) e 28 bairros.
- Revisão automática do diff (`/code-review`, nível medium) achou 6 problemas, todos corrigidos antes do commit:
  1. existem 39 CNES reais começando com 99, então os códigos de teste 99xxxxx podiam colidir com um real e derrubar a carga; agora os de teste começam com a letra T (todo CNES real é só número, conferido no arquivo do Brasil inteiro);
  2. o histórico de teste dependia da ordem em que o Postgres devolvia as linhas; ganhou `order by`, e o teste de idempotência passou a comparar também os valores do histórico;
  3. o seed falhava num banco sem a carga do CNES (faltavam os tipos de unidade); agora ele mesmo grava os tipos oficiais (`scripts/lib/tipos.ts`);
  4. os testes que apagam dados só rodam contra banco de localhost, nunca contra o Neon;
  5. com `?teste=1`, a API passou a informar uma `fonte_teste` própria, para não atribuir dado inventado ao IBGE;
  6. o README dizia que os códigos de teste estavam "fora da faixa real", o que era falso; texto corrigido.

## 5. Etapa 4 – identidade visual, design system, mascote e animações base (20/11/2026)
**Pedido:** "Ok" (seguir para a etapa 4).

**O que foi feito / correções:**
- Logotipo, mascote Norte (5 estados), tokens de cor/tipografia/espaço/raio, tema claro e escuro, componentes base, abertura animada e loading, páginas Início, Sobre os dados (versão inicial), Design system e página não encontrada.
- O cálculo de contraste achou um par abaixo do AA (verde sobre verde-claro, 4,31); o verde usado em texto foi escurecido para `#186E4F`.
- O axe (verificador de acessibilidade) apontou 4 problemas, corrigidos: rótulo do botão "Ligar 192" diferente do texto visível, selo e fonte fora de regiões da página, tabela com rolagem sem foco de teclado e página 404 sem h1.
- Revendo as capturas de tela: a tabela de contraste mostrava "NaN" porque o CSS compactado usa `#fff` (forma curta) e a função só entendia 6 dígitos; os braços do Norte sumiam no tema escuro. Os dois foram corrigidos e cobertos por teste.
- Medido: JavaScript inicial de 79 KB comprimido (orçamento: 110 KB).
- Revisão automática do diff (`/code-review`, nível medium) achou mais 9 pontos, todos corrigidos: a textura da tela inicial criava rolagem lateral entre 640 e 1110 px; 6 seções do `/design` ficavam sem nome para leitor de tela (id com espaços); o aviso "Dados de teste" nunca apareceria porque o front não repassava `?teste=1` para a API; os códigos das cores no `/design` não acompanhavam a troca de tema; o Norte em alerta aparecia sem o SAMU 192 ao lado; havia cor de texto fixa (`text-white`) em vez de token; a linha de fonte não usava a forma "atualizado em"; a faixa de urgência repetiria id se aparecesse duas vezes; o skeleton calculava largura negativa a partir da 8ª linha. A verificação no navegador passou a cobrir as larguras 320, 640, 768, 1024 e 1110 px.

## 6. Redesenho da identidade visual (20/11/2026)
**Pedido:** "Tá horrível. Tá muito minimalista, tá muito esquisito... Eu quero um site com um design maravilhoso, com uma inteligência visual maravilhosa, uma identidade visual linda... Um site que a pessoa abre e fala: que site lindo."

**O que foi feito:**
- Novo conceito "carta náutica viva": palco noturno de oceano (cabeçalho, abertura da página, mapa e rodapé) com aurora, estrelas, rosa dos ventos girando devagar e o litoral do Rio com morros, bondinho e ondas, tudo em SVG feito em código.
- Fontes trocadas por Bricolage Grotesque (títulos) e Plus Jakarta Sans (texto); logotipo e mascote com degradê, brilho e volume; o Norte ganhou o estado "acenando" e olhos que seguem o cursor.
- Tela inicial nova: busca de município com autocompletar acessível, números reais animados (de `/api/resumo`), seis portas do SUS com ilustrações próprias, mapa do estado com as 4.123 unidades reais acesas e painel por município (de `/api/panorama`, com malha do IBGE carregada no banco pela migration 003), como funciona, prévia do chat do Norte, faixa de urgência e rodapé completo.

**Correções durante o trabalho (vistas nas capturas de tela):**
- No celular a página vazava para a direita: o campo de busca forçava a coluna a 430 px; resolvido com `min-w-0` e `w-0` no campo.
- Os morros quase não apareciam (escuros sobre o fundo escuro): ganharam camadas mais claras, contorno de luz e brilho de horizonte.
- Os braços do Norte sumiam no palco escuro; o cabeçalho ficava cinza por ser translúcido sobre o fundo claro.
- O campo de busca recebia foco sem anel visível; as estrelas continuavam animando para quem pede menos movimento (atraso da animação não era zerado).
- Medido: Lighthouse no celular 97 (desempenho), 100 (acessibilidade), 100 (boas práticas); JavaScript inicial de 89 KB comprimido.
- Revisão automática do diff (`/code-review`, nível medium) achou 10 pontos, todos corrigidos: a animação dos pontos do mapa nunca rodava (o `ResizeObserver` dispara uma vez no início e cancelava tudo); o mapa quebraria em silêncio num banco sem a malha; a tela mostrava os números embutidos como se fossem da API enquanto ela não respondia; "Explorar" com o campo vazio escolhia Angra dos Reis sozinho; seta para baixo sem sugestões deixava o campo travado; a busca não tentava de novo depois de uma falha; o painel do mapa era relido pelo leitor de tela a cada passada de mouse; unidades de teste ficavam fora do desenho; a data do CNES podia vir da carga de teste; o gerador de amostras não parava com aviso claro sem carga do CNES.
- Depois das correções, a verificação no navegador pegou um erro real ("undefined is not iterable"): o horário do quadro de animação pode vir antes do instante inicial, a conta do progresso ficava negativa e o desenho lia pontos de índice negativo. O contador de números tinha o mesmo risco (número negativo por um instante). Os dois passaram a limitar o progresso entre 0 e 1.

## 7. Redesenho v3 – "guia de bolso ilustrado" (20/11/2026)
**Pedidos:** "Queria algo leve, mas não minimalista... lindo, maravilhoso, sem cara de inteligência artificial... feito com detalhes... limpo, com animação, bom para a pessoa enxergar o site de forma prática." Depois: "pense como um designer"; "você que vai pesquisar e fazer"; e "quero um mapa interativo já na página inicial" (escolheu o mapa interativo na primeira tela).

**O que foi feito:**
- Diagnóstico da v2: aurora, vidro, texto em degradê e fundo escuro são clichês de site gerado. Nova direção: papel e tinta, serifada editorial (Fraunces), traço à mão (filtro SVG), sombra impressa, fita adesiva, carimbo do 192.
- Dois rascunhos estáticos com os dados reais (A: busca e mapa lado a lado; B: portas primeiro); o usuário pediu o mapa interativo na primeira tela, como no A.
- App refeito: tokens, fontes, logo, Norte, ilustrações, layout, busca, mapa (papel e tinta, legenda que filtra, alfinete com o nome do município escolhido), portas, números em estilo cartaz, como funciona, prévia do Norte e SAMU em carimbo. `Cenario.tsx` e as classes do palco escuro foram removidos.

**Correções vistas nas capturas:** o rótulo coral não passava no contraste (4,28; escurecido para `#B24A24`); o alfinete do município não aparecia (a animação CSS anulava a posição no SVG) e depois ficava por baixo dos pontos (passou para uma camada própria); o Norte cobria a legenda e depois o parágrafo (foi para baixo das portas, com um balão explicando o mapa); o seletor do mapa cortava o texto; rolagem lateral em 1024 px por causa da rota tracejada sem largura definida.

## 8. Mapa de verdade na primeira tela (20/11/2026)
**Pedido:** "O mapa tem que ser muito melhor... mapa interativo, onde vai ter zoom, onde vai ter como clicar em cada unidade, ver as informações da unidade, como endereço, CEP, a categoria e tudo mais. Um mapa realmente de verdade, muito completo."

**O que foi feito:** o desenho dos contornos deu lugar a um mapa real com Leaflet e OpenStreetMap (blocos com tom de papel; invertidos no modo escuro), zoom e arraste, as 4.123 unidades agrupadas (`leaflet.markercluster`) com pins na forma de cada tipo, filtro por tipo, voo até o município escolhido na busca, e a ficha da unidade ao clicar (tipo, endereço, bairro, município, CEP, telefone clicável, horário em português claro, serviços registrados, "Como chegar" no Google Maps e "Abrir no app de mapas"). Lista das unidades da área visível como alternativa acessível. Novas rotas `/api/unidades/mapa` e `/api/unidades/:cnes`, com plano B.

**Correções vistas nas capturas e medições:** número dos grupos fora do centro; textos do CNES sem acento ("Manha e a Tarde" → "Manhã e tarde", tipos com acento); filtros ocupando muito espaço no celular (viraram uma linha com rolagem lateral); mapa abrindo com o estado cortado (agora enquadra o RJ); Lighthouse caiu para 90/97/96 (grupos pequenos demais para o toque, blocos borrados em tela de alta densidade e o mapa atrasando a primeira pintura) e voltou a 92–93/100/100 com grupos de 40 px, blocos retina e montagem do mapa só quando o navegador fica livre.

## 9. Tela cheia, localização, CEP, ficha compacta e município enquadrado (20/11/2026)
**Pedidos:** publicar no `main` para o deploy automático ("eu autorizo tudo"); mapa em tela cheia no celular e no computador; pedir a localização e levar às unidades mais próximas; busca por CEP; ficha menor no celular; ao escolher um município, enquadrar o município inteiro. Depois, uma captura mostrando o mapa por cima da tela de abertura.

**O que foi feito:** botão de tela cheia (Esc sai); "Usar minha localização" (permissão do navegador; a posição fica só no aparelho) e CEP no mesmo campo de busca (`/api/cep/:cep`: BrasilAPI, com ViaCEP de reserva; só RJ; nada gravado), ambos com a lista "Mais perto", distância em linha reta e marcador de origem; município escolhido desenha o contorno do IBGE (`/api/municipios/:id/contorno`) e enquadra o município todo; ficha mais compacta no celular; filtro "Só quem atende SUS" ligado por padrão (a unidade mais próxima estava saindo uma clínica privada).

**Correções:** o mapa aparecia por cima da abertura e do cabeçalho (camadas do Leaflet com z-index alto; resolvido com `isolate` no bloco do mapa); a BrasilAPI responde 400 para CEP inexistente (tratado como "não encontramos"); nomes longos na lista "Mais perto" alargavam a página no celular; os botões do mapa viraram só ícone no celular.

## 10. Só rede do SUS (20/11/2026)
**Pedido:** "Está aparecendo hospitais particulares também. Nosso site deve ser alimentado apenas com as APIs da documentação, que são de saúde pública."

**O que aconteceu:** a fonte sempre foi o CNES (da documentação), mas o CNES cadastra também estabelecimentos privados, e o mapa tinha a opção "Mostrando todas". **Correção:** a carga passou a descartar privados sem atendimento SUS (1.088); ficam 3.038 unidades: 2.893 públicas e 145 conveniadas que declaram atender pelo SUS (marcadas na ficha como "Conveniada: atende pelo SUS"). O botão "Mostrando todas" foi removido e as amostras do plano B foram geradas de novo. Também: a rodinha do mouse sobre o mapa passou a dar zoom em vez de rolar a página.

## 11. Primeira seção na altura da tela e filtros de escolha direta (20/11/2026)
**Pedidos:** regra de design: no computador, todo o conteúdo da primeira seção deve caber na tela, sem rolar (o usuário, numa tela grande, ainda precisava rolar); os filtros do mapa não podem ser de "desmarcar" (para ver só um tipo era preciso desligar todos os outros).

**O que foi feito:** a primeira seção passou a ter exatamente a altura que sobra na tela (`useAlturaDaTela`), o mapa se ajusta a essa altura, a lista "Mais perto" virou um painel sobre o mapa no computador e o título também respeita a altura da tela. Filtros: "Todas" + um tipo por vez. Conferido em 1920×944, 1440×900, 1366×768, 1280×720 e 1024×768 (cabe em todos, inclusive com a lista "Mais perto" aberta) e a rodinha do mouse testada no navegador (dá zoom e a página não rola).

**Correções no caminho:** na primeira tentativa a lista "Mais perto" espremia o mapa para 194 px e a coluna da busca passava do limite em janelas de 720 px de altura.

## 12. Ficha da unidade compacta, sem rolagem (20/11/2026)
**Pedido:** "Estou achando os cards com fontes muito grandes. Não tem necessidade de scroll. Dá pra encaixar tudo num card. Veja isso tanto no mobile quanto no PC."

**O que foi feito:** a ficha foi refeita em linhas curtas (rótulo à esquerda, valor à direita), letra de 13 px, título de 17 px, serviços numa linha só e um botão "Como chegar". Os botões do mapa ficaram lado a lado no computador para a ficha começar mais acima. Medido no navegador com as 8 unidades mais próximas em 4 telas (1920×944, 1366×768, iPhone 13 e iPhone SE): nenhuma ficha tem rolagem interna nem sai do mapa. **Correção no caminho:** em 1366×768 a ficha ainda passava 29 px da borda do mapa.

## 13. Celular: o mapa é a tela (20/11/2026)
**Pedido:** no celular a página parecia uma landing page com um campo de CEP; o mapa tem que ser o principal, com CEP e tudo na mesma tela, usando a largura toda e sem tanta borda, para a pessoa entrar e já usar.

**O que foi feito:** abaixo de 1024 px a primeira seção virou o mapa de borda a borda, na altura visível da tela, com a busca (município ou CEP) e o botão de localização flutuando no topo, os filtros numa linha logo abaixo e uma folha de baixo com três estados: convite ("Ver unidades perto de mim"), as 3 mais próximas (com "ver mais") e a ficha da unidade. O município buscado é enquadrado entre a busca e a folha, e a unidade escolhida aparece acima da ficha. O título grande saiu da primeira tela do celular; o conteúdo editorial continua ao rolar. O computador não mudou.

**Correções e medições:** o estado não cabia inteiro na abertura (zoom fracionado no celular); a unidade escolhida ficava atrás da folha (centro deslocado); o plano B não informava o município de cada unidade (contagem por município dava zero). Lighthouse no celular: desempenho caiu de 95 para 64–72 porque o maior elemento da tela agora é um bloco do mapa, que depende do código do mapa; tentativas: pré-conexão, carregar o mapa junto com a página, blocos em definição normal (sem ganho, revertido), compressão no servidor local igual à da Vercel e a folha de baixo visível desde o primeiro instante (eliminou o salto de layout, 0,15 → 0,04). Acessibilidade e boas práticas seguem em 100.

## 14. Celular mais leve e pedido de banco em tempo real (21/11/2026)
**Pedido (com captura do iPhone):** "É muita informação num lugar só... tem que ser mais leve, mais prático. Tá com coisas muito grandes." Diminuir o aviso de dados offline e resolver a API para ficar em tempo real.

**O que foi feito (celular):** o selo acadêmico saiu do topo (segue no rodapé da página); o aviso offline virou uma linha fina ("Dados de 18/11/2026 (modo offline).") em vez de um bloco de 3 linhas; busca mais baixa com botão só de seta; filtros em pílulas de 34 px (área de toque de 44 px); folha de baixo só com a pergunta e o botão (114 px de altura); fonte e faixa do SAMU em uma linha pequena. Mapa livre na abertura: de ~45% para 47–66% da tela, conforme o aparelho.

**Banco em tempo real:** a Vercel responde `banco: nao_configurado` e não há `DATABASE_URL` nesta máquina. O usuário escolheu criar o banco Neon pela aba Storage da Vercel; a carga no Neon depende de ele criar o banco e passar a `DATABASE_URL` para este ambiente.

## 15. Banco de produção no ar: Neon carregado (21/11/2026)
**Pedido:** "Eu já criei o banco. Agora é só você fazer a conexão. E já está conectado na Vercel." O usuário colou a conexão no chat (depois de duas tentativas com o endereço do Neon Auth, que não serve para isso).

**O que foi feito:** as 3 migrations foram aplicadas no Neon e os dados reais foram copiados do banco local (as mesmas linhas geradas por `carga:ibge` e `carga:cnes`): 92 municípios, 92 malhas, 10 tipos, 3.038 unidades (3.037 com localização, 0 de teste, 0 particulares sem SUS) e 552 contagens. Produção conferida com curl: todas as rotas respondem `modo: "online"` (resumo 0,5 s; mapa 0,7 s; primeira chamada com o banco "dormindo" 1,8 s).

**Correção no caminho:** esta máquina não alcança a porta 5432 do Neon (só sai por HTTPS), então `db:migrar` e `carga:*` não conectam direto. Solução: `scripts/copiar-para-neon.mjs` (`npm run neon:copiar`), que usa a API SQL do Neon em HTTPS e grava tudo numa transação só. A conexão foi usada só em variável de ambiente, nunca gravada no repositório. **Pendência do usuário:** trocar a senha do banco no Neon, porque ela passou pelo chat.

## 16. Pins no lugar errado: conferência pelo endereço (21–22/11/2026)
**Pedido:** "Tem alguns hospitais que não estão na localização certa. Por exemplo, a UPA [...] não está no endereço onde ela está." Depois: "Inclusive na Taquara também e em outros lugares." O usuário escolheu corrigir pelo endereço, com aviso.

**Causa:** a carga copia fielmente a latitude/longitude do CNES, e o próprio cadastro está errado em parte das unidades (ex.: UPA Ilha do Governador e UPA Magalhães Bastos caíam no Centro do Rio). Segundo achado: a BrasilAPI devolve o mesmo ponto para todo CEP do Rio.

**O que foi feito:** "Como chegar" passou a usar o endereço escrito; a busca por CEP pega o ponto no OpenStreetMap; migration 004 (`lat_cnes`, `lon_cnes`, `localizacao_origem`); `npm run carga:conferir` consulta o endereço das 3.038 unidades no OpenStreetMap (cache versionado) e decide. Resultado: 1.821 confirmados, **235 pins movidos para o endereço** (a ficha avisa "Pin posicionado pelo endereço (aproximado)"), 209 duvidosos e 773 não encontrados ficam como no CNES. OpenStreetMap declarado como fonte de apoio não governamental em "Sobre os dados".

**Correções no caminho:** (1) metade das consultas voltava vazia (CNES escreve "RUA" onde o mapa tem "Avenida"): segunda tentativa só com o nome da via. (2) A primeira regra ("longe = move") moveria 444 pins e estragava alguns certos (UPA Costa Barros iria para Botafogo por causa da "Estrada de Botafogo"; institutos da Av. Venceslau Brás iriam para Santa Cruz). Testei exigir o nome do bairro no resultado, o CEP (o OpenStreetMap não devolveu nenhum) e "rua de nome único", e nenhuma bastou. Regra final: só move se o endereço achado ficar a até 2,5 km do bairro do cadastro, consultado à parte. (3) Na Taquara, as 7 unidades tiveram o ponto do CNES confirmado pelo endereço (a UPA fica mesmo ao lado do terminal do BRT); erros menores que 1 km não são detectados.

## 17. Mapa claro, bairros e pins no prédio certo (22–26/11/2026)
- Pedidos: mapa menos escuro e sem ícones banais; pins no lugar exato; zoom contínuo sem "flash"; tema claro padrão (público mais velho) com opção escura; mapa ocupando a primeira seção no computador; busca por bairro, destacando o contorno do bairro em vez de dar zoom num ponto.
- Correções que o usuário pediu: tolerância de 1 km "é muita coisa" → 50 m; UPA da Taquara em cima do BRT; "são muitos lugares".
- O que precisou ser corrigido no caminho: CARTO exige chave (trocado por OpenFreeMap + MapLibre 4); MapLibre 6 quebra no Vite; OpenStreetMap sozinho só corrigia 366 unidades e não achava a UPA da Taquara.
- Google com chave foi escolhido e depois descartado pelo usuário ("não quero ter gastos nem esse trabalho"). Solução gratuita e sem chave: **Overture Maps Places**. A primeira regra aceitou nomes parecidos demais ("Cartão de Todos Jacarepaguá" no lugar da UPA, "Guarani I" no lugar do "Guarani III", "Centro Médico João XXIII" no lugar da UPA): palavras do bairro e do município deixaram de contar, o nome tem de bater dos dois lados, número da unidade e da porta não podem conflitar, UPA/CAPS precisam do tipo no nome e, longe do CNES, só com prova do bairro.
- Resultado (26/11/2026, banco local): 446 pins no prédio pela Overture, 53 pelo OpenStreetMap, 163 pelo endereço, 2.376 no CNES. Conferidas à mão: UPAs Taquara, Ilha do Governador, Magalhães Bastos, Engenho de Dentro e Manguinhos (todas no prédio) e amostras sorteadas.
- 27/11/2026: o usuário viu no celular que nada tinha mudado. Causa: só o banco local estava corrigido; o site usa o Neon. Copiado com `neon:copiar` (migrations 004–006 aplicadas no Neon, 3.038 unidades). Conferido na produção: UPAs Taquara, Ilha do Governador e Magalhães Bastos com `localizacao_origem = overture`.
- 27/11/2026: busca por bairro trazia só as 8 mais perto do centro do bairro, misturando bairros vizinhos. Agora a lista mostra primeiro todas as unidades cadastradas no bairro no CNES (com "· no bairro"), depois as de perto (com "· perto"); "Ver mais" também no computador. O ponto do mapa (`/api/unidades/mapa`) ganhou o campo `bairro` (normalizado) e a regra `src/util/bairro.ts` aceita o nome cortado do CNES ("TAQUARA JACAREPAGU" conta como Taquara).
- 27/11/2026: "pin certo, endereço errado" (UPA da Taquara). A ficha mostrava o endereço do CNES mesmo quando o pin veio da Overture Maps. Agora, com pin da Overture, a ficha mostra o endereço que acompanha esse lugar na Overture (`rua_mapa`, `cep_mapa`, migration 007; 432 unidades) e o do CNES numa linha pequena quando difere; "Como chegar" vai direto ao ponto do pin quando ele foi conferido no prédio. Tentativa descartada: busca reversa do OpenStreetMap (devolvia a rua lateral mais próxima, p. ex. "Rua Marechal José Bevilacqua" para a UPA da Taquara).
- 27/11/2026: ao escolher bairro (ou município, ou buscar CEP) no celular o teclado não fechava. O campo agora perde o foco ao escolher (`BuscaMunicipio.tsx`), e o teclado fecha.
- 27/11/2026: "no iPhone, com a barra do Safari, fica tudo apertado". Nova variante `baixa` (celular com até 760 px de altura visível, `src/index.css`): na tela do mapa o cabeçalho some e o logo vai para o lado da busca (leva a "Sobre os dados", onde fica o modo escuro), filtros de 30 px, folha e faixa do SAMU mais enxutas. Telefones altos e computador não mudam. Conferido em 390×664 (iPhone 13 com Safari), 375×548 (iPhone SE com Safari) e 390×844.
- 27/11/2026: lista do bairro na tela baixa "não respirava". Agora mostra 2 linhas, "Ver todas (N)" sobe para o título, a dica fica curta ("6 no bairro, depois as de perto."); o mapa fica com cerca de 2/3 da tela (`useTelaBaixa`).
- 27/11/2026: regra nova do usuário: nas listas, UPA primeiro, depois clínica da família/UBS, hospital, maternidade, policlínica e CAPS (dentro do bairro e das de perto), em todas as buscas (`src/util/prioridade.ts`, registrada no CLAUDE.md).
- 27/11/2026: títulos da lista mais curtos ("Taquara e arredores", "Perto de você", "Perto de <CEP>") com subtítulo em itálico coral que diz a ordem ("6 no bairro · UPA e clínica da família primeiro").
- 27/11/2026: regra do usuário: o hospital mais perto sempre aparece na lista (mesmo longe e com a lista fechada), marcado "· o mais perto".
- 27/11/2026: Recreio dos Bandeirantes mostrava só UBS. Novo passo "O que você procura?" depois de escolher o lugar (opções com a distância da mais perto de cada tipo, "Ver tudo, por prioridade" e "trocar"); a UPA mais perto também passou a entrar sempre na lista completa.
- 27/11/2026: "Taquara → hospital não mostrou o Cardoso Fontes". Causa: lista limitada às 8 mais perto e "hospital" misturava geral com especializado (psiquiátricos e dermatologia passavam na frente). Agora hospital geral 24 h vem primeiro (campo `nivel` do ponto do mapa), especializados e militares sem SUS ambulatorial vão para o fim, tipo escolhido mostra até 20 km (bairros vizinhos) e "Ver tudo" sempre traz as 2 UPAs e os 3 hospitais gerais 24 h mais perto. Taquara → Hospital: Raphael de Paula Souza, Carlos Chagas, Cardoso Fontes, Lourenço Jorge...
- 27/11/2026: "quero deslizar para cima e já aparecer tudo, como puxar uma etiqueta". A folha do celular agora acompanha o dedo: puxar para cima abre a lista inteira (até metade da tela), para baixo fecha; tocar numa unidade continua abrindo a ficha. Correção no caminho: o arrasto era cancelado pelo navegador por seleção de texto; a folha ganhou `user-select: none`.
- 27/11/2026 (madrugada): "por que tem hospital que não atende SUS? Faça uma revisão geral". Revisão das 3.038 unidades:
  - O campo `CO_AMBULATORIAL_SUS` não serve como filtro: marca "NÃO" em hospitais militares, mas também em CAPS, UBS e policlínicas municipais e na UPA de Barra do Piraí. Por isso o filtro novo é pelo que a unidade é.
  - Saem 64 cadastros: 43 de acesso fechado (hospitais e policlínicas do Exército, Marinha, Aeronáutica, PM, Bombeiros e unidades de presídio, incluindo o Hospital Geral do Rio de Janeiro, que é do Exército) e 21 que não são porta de atendimento (Sala Lilás de Mangaratiba cadastrada como pronto atendimento; vigilância, coordenação, subsecretaria, farmácia, NASF e laboratório cadastrados como UBS/policlínica). Ficam 2.974.
  - Hospital "geral" que pelo nome é de uma especialidade só (Dermatologia Sanitária, Infectologia São Sebastião, Retaguarda Gonçalense) passa a "especializado". A lista mostra "Hospital geral 24 h / geral / especializado".
  - UBS dividida pelo nome: 1.419 clínicas da família (CF, ESF, USF, PSF), 120 centros de saúde (CMS), 61 postos e 528 outras UBS.
  - UPAs conferidas: os pronto atendimentos sem "UPA" no nome são Unidades Pré-Hospitalares, Postos Médicos Sanitários de Duque de Caxias e hospitais de pronto-socorro; ficam.
- 30/11/2026: "no computador, perto de mim dá a mais de 5 km da minha casa; tem que pedir a permissão toda vez, do jeito certo". Causa: o computador não tem GPS (o navegador estima pela rede) e o site aceitava a primeira resposta, até uma guardada de 1 min, sem olhar a precisão. Agora cada toque pede de novo e espera a melhor leitura; se o erro passar de 300 m, o mapa mostra o círculo da área provável, avisa e deixa arrastar o pin até a casa.
- 30/11/2026: o usuário preferiu tirar o "perto de mim" do computador (a estimativa pela rede erra demais). Acima de 1024 px não há botão de localização; o painel pede CEP, bairro ou município. No celular continua, com o aviso de precisão e o pin arrastável.
- 30/11/2026: entrega final. README reescrito com problema, público-alvo, fontes e níveis, esquema do banco (Mermaid), como rodar, plano B, dados de teste, privacidade, limitações e critérios de avaliação; registro das APIs de apoio em `data/amostra/README.md` (Overture, Nominatim, contorno, OpenFreeMap) com exemplos reais; "Sobre os dados" com todas as fontes e datas. Roteiro do vídeo entregue à parte (fora do repositório, a pedido do usuário).
- 30/11/2026: "UPA da Cidade de Deus continua com o pin no lugar errado". Causa: o nome da unidade é o nome do bairro (as palavras do bairro eram ignoradas na comparação) e a rua vinha com grafia diferente ("EDGAR" × "Edgard Werneck"). Agora o nome do bairro vale quando o nome no mapa também diz o tipo, não tem outra palavra própria e fica na mesma rua; e a rua aceita uma letra de diferença por palavra. +18 pins no prédio (453 pela Overture). Casos errados que apareceram na conferência e foram bloqueados por teste: Hospital Infantil e Maternidade de Belford Roxo no lugar do Hospital Municipal. Medido: só 13 das 2.314 unidades restantes têm o número da porta no OpenStreetMap, então o endereço não resolve o resto; Google seria pago e raspar a página do Google viola os termos.
- 30/11/2026: "mais de mil lugares fora do lugar é muita coisa, tem que estar no local exato". Achada uma fonte oficial que resolve boa parte: o CNEFE do IBGE (Censo 2022), com endereço e coordenada medida em campo de 15.402 estabelecimentos de saúde do RJ. Casamento por mesma rua + mesmo número + nome de saúde compatível (bloqueados na conferência: vizinhos particulares, laboratório, secretaria, residência terapêutica, e o Hospital São Francisco que ia para o Hospital Militar da mesma rua). Resultado: 1.341 unidades no endereço/prédio exato (1.068 CNEFE, 242 Overture, 31 OSM), antes 506; 105 pelo endereço; 1.528 ficam no ponto do CNES (910 perto da rua, 618 sem conferência).
- 30/11/2026: ficha das unidades com o pin não conferido passa a dizer "Posição como está no cadastro do Ministério (não conferida)".
- 01/12/2026: "o enunciado pede no README todos os prompts que eu usei". Prompts colocados no próprio README (seção "Prompts usados"), tirados do histórico da sessão: as 60 mensagens na íntegra e em ordem, mais as 10 respostas às perguntas de múltipla escolha; omitidas a conexão do banco (senha), endereços internos do Neon e um esquema SQL colado.
- 01/12/2026: o usuário quer doar o sistema ao Estado do RJ. Licença MIT no repositório (`LICENSE`) e seção "Licença e uso pelo poder público" no README. Fora do repositório (entregues ao usuário): planilha de divergências do CNES por município, proposta em PDF e plano passo a passo com os canais oficiais pesquisados (Fala.BR/OuvSUS, OuvERJ/SES-RJ, DATASUS, Escritório de Dados/Data.Rio, 1746, Alerj).
