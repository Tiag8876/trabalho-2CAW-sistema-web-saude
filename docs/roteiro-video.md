# Roteiro do vídeo (até 5 minutos) – Bússola SUS

**Formato:** tela do site em destaque, com as duas webcams num canto (você em cima, Gabriel embaixo). Quem fala aparece maior, se o programa de gravação permitir.
**Apresentadores:** **A** = você (conduz a demonstração no navegador) · **G** = Gabriel (explica dados, banco e regras).
**Antes de gravar:**
- Navegador em 1440×900 no `https://2caw-sistema-saude.vercel.app`, sem outras abas.
- Celular espelhado ou modo celular do navegador (F12 → ícone de celular → iPhone 13).
- Uma aba já aberta em `/sobre` e outra no GitHub (README).
- Testar o áudio. Falar devagar: o tempo abaixo já tem folga.

---

### 0:00 – 0:30 · Abertura e problema (A)
**Tela:** página inicial no computador, mapa do RJ com os números agrupados.

> **A:** "Oi, eu sou ___ e esse é o Gabriel. Esse é o Bússola SUS. Quando a gente precisa de atendimento, a dúvida é: vou na UPA, na clínica da família ou no hospital? E qual fica mais perto? Os dados existem, no cadastro do Ministério da Saúde, mas são difíceis de usar. A gente transformou isso num mapa simples, para o estado do Rio de Janeiro."

> **G:** "É um projeto acadêmico, não é serviço oficial, e não substitui atendimento. Em emergência, SAMU 192, que fica fixo embaixo em toda tela." *(apontar a faixa)*

### 0:30 – 1:15 · Dados abertos e banco (G)
**Tela:** aba do GitHub no README, rolando até a tabela de fontes e o diagrama do banco.

> **G:** "Usamos dados abertos de verdade. O CNES, do Ministério da Saúde, é um arquivo de 57 megas que a gente baixa e processa: nível C. O IBGE entra por API, nível A: municípios, contornos e população. Gravamos tudo num PostgreSQL com sete tabelas relacionadas: unidades, municípios, tipos, bairros, cargas, contornos e contagens. Cada carga fica registrada com a data, e é isso que aparece como 'atualizado em' no site."

> **G:** "Uma regra importante: só aparece a rede do SUS aberta ao público. Tiramos os particulares sem SUS e as unidades de acesso fechado, como hospitais militares e de presídio. Sobram 2.974 unidades."

### 1:15 – 2:45 · Fluxo principal no celular (A)
**Tela:** modo celular (iPhone 13).

1. *(digitar "Taquara" e escolher o bairro)*
   > **A:** "No celular, o mapa é a tela. Eu digito o meu bairro… o mapa destaca o contorno do bairro e o teclado já fecha."
2. *(aparece "O que você procura?")*
   > **A:** "Aí ele pergunta o que eu procuro. Cada opção já mostra a distância da mais perto: UPA a 2 km, clínica da família, hospital…"
3. *(tocar em **Hospital**)*
   > **A:** "Escolhendo hospital, vêm primeiro os hospitais gerais com plantão 24 horas, como o Cardoso Fontes, e depois os especializados."
4. *(tocar em "trocar" → "Ver tudo, por prioridade"; puxar a folha para cima com o mouse)*
   > **A:** "Em 'Ver tudo' a ordem é UPA, clínica da família, hospital… e a UPA e o hospital mais perto sempre aparecem. Puxando a folha para cima, vem a lista inteira."
5. *(tocar na UPA de Jacarepaguá → ficha)*
   > **A:** "Tocando na unidade, abre a ficha: endereço, telefone, horário, serviços e 'Como chegar', que abre a rota."

### 2:45 – 3:30 · Precisão dos pins (G)
**Tela:** ficha da UPA aberta, com o pin no mapa.

> **G:** "Um problema que achamos: o próprio CNES tem coordenadas erradas. A UPA da Ilha do Governador, por exemplo, aparecia no Centro, a 11 km. A gente conferiu cada unidade com duas bases abertas e gratuitas, a Overture Maps e o OpenStreetMap. Só move o pin quando o nome bate e o lugar fica no bairro do cadastro. Corrigimos mais de 600 pins, e a ficha diz de onde veio a posição." *(apontar "Pin conferido na Overture Maps")*

### 3:30 – 4:15 · Computador, "Sobre os dados" e plano B (A)
**Tela:** voltar ao modo computador; digitar um CEP; depois abrir `/sobre`.

> **A:** "No computador é o mesmo fluxo, com um painel ao lado do mapa. Aqui a busca é por CEP, bairro ou município: tiramos o 'perto de mim', porque sem GPS o navegador erra por quilômetros."

> **A:** *(em /sobre)* "Na página 'Sobre os dados' ficam todas as fontes com a data de atualização e os avisos de uso. E se o banco cair, o site continua funcionando com uma amostra real guardada, e avisa 'modo offline'."

### 4:15 – 4:45 · Acessibilidade e privacidade (G)
**Tela:** apertar Tab algumas vezes no painel (mostrar o anel de foco); trocar para modo escuro e voltar.

> **G:** "Pensamos no público mais velho: tema claro, letra legível, botões grandes, dá para usar só pelo teclado, e o contraste é testado automaticamente. Não pedimos nenhum dado pessoal: sem login e sem rastreio, e a localização do celular fica só no aparelho."

### 4:45 – 5:00 · Limitações e fechamento (A e G)
> **A:** "Limites: o cadastro pode estar desatualizado e a distância é em linha reta. Está tudo no README, junto com os prompts que usamos."

> **G:** "O código e o README estão no GitHub, e o site está no ar no link da descrição. Obrigado!"

---

**Dicas:**
- Se passar do tempo, corte o modo escuro (4:15) e o CEP no computador (3:30).
- Não leia o roteiro palavra por palavra: use as falas como guia.
- Deixe o link `https://2caw-sistema-saude.vercel.app` na descrição do vídeo.
