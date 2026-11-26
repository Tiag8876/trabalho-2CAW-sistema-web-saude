# Bússola SUS – RJ

Localizador de unidades do SUS no estado do Rio de Janeiro, com orientação sobre qual tipo de unidade procurar. Projeto acadêmico de Programação Web (sistema nº 5 do enunciado em `docs/atividade.pdf`). **Não é um serviço oficial do SUS ou do Ministério da Saúde.**

> README completo (fontes, esquema do banco, decisões, limitações) é entregue na etapa 12. Regras do projeto em `CLAUDE.md`.

## Como rodar (desenvolvimento)

```bash
npm install
npm run dev      # API em :3001 e front em :5173 (o Vite repassa /api para a API)
npm test
npm run build
```

## Identidade visual e design system

Conceito "guia de bolso ilustrado": papel claro e tinta azul-escura, títulos em serifada editorial (Fraunces), ilustrações próprias em traço levemente irregular, sombras "impressas", fita adesiva e carimbos. Um mapa de verdade (Leaflet, com mapa-base claro do OpenFreeMap feito com dados do OpenStreetMap) ocupa a primeira tela inteira, com a busca por município, bairro ou CEP num painel sobre ele: zoom, as unidades da rede do SUS (CNES) agrupadas e, ao clicar numa unidade, a ficha com endereço, CEP, telefone, horário, serviços e "como chegar". Logotipo próprio (rosa dos ventos com agulha âmbar) e mascote "Norte" com 6 estados. Contraste AA conferido por teste automático nos dois temas; tudo fica parado para quem pede "reduzir movimento". Lighthouse no celular: desempenho 92–93, acessibilidade 100, boas práticas 100. Mapa: © colaboradores do OpenStreetMap, OpenMapTiles e OpenFreeMap (apoio, não governamental). Vitrine dos componentes em `/design`.

## Banco e carga dos dados

```bash
service postgresql start          # Postgres 16 local
cp .env.example .env              # DATABASE_URL do banco local
npm run db:migrar                 # cria as tabelas (pode rodar de novo, não repete)
npm run carga:ibge                # municípios, centroides e população (APIs do IBGE)
npm run carga:ibge -- --offline   # mesma carga a partir de data/amostra/ (plano B)
npm run carga:cnes -- --baixar    # baixa o CNES e grava as unidades do RJ
npm run carga:overture            # baixa da Overture Maps (base aberta de lugares, sem chave) os estabelecimentos de saúde do RJ
npm run carga:conferir            # confere o ponto de cada unidade com o endereço (OpenStreetMap, apoio) e corrige os pins errados
```

## Dados de teste (fictícios)

O banco pode receber dados **inventados** para desenvolver e demonstrar o sistema. Toda linha gerada tem `is_teste = true`, nomes com "Teste", códigos que nunca coincidem com os reais (municípios com código começando em 99, que não é código de UF; CNES começando com a letra T, já que todo CNES real é só número; tipos 901 e 902), telefone sempre vazio e pontos no mar, ao sul de Cabo Frio, para nunca parecerem um lugar real. A API **esconde** esses dados por padrão; com `?teste=1` eles aparecem e a resposta traz `contem_dados_teste: true` e uma `fonte_teste` própria, que fazem o front mostrar o aviso "Dados de teste, não são reais".

Funciona mesmo antes da carga do CNES (o seed grava os tipos de unidade oficiais de que precisa); só exige `db:migrar` e `carga:ibge` (online ou `--offline`).

```bash
npm run seed:teste    # apaga o teste anterior e gera de novo (rodar duas vezes dá o mesmo resultado)
npm run seed:limpar   # apaga só as linhas com is_teste = true; os dados reais não mudam
```

Linhas geradas por tabela:

| Tabela | Linhas | Como os valores são inventados |
|---|---|---|
| `cargas` | 12 | uma por mês de nov/2025 a nov/2026, **sem maio/2026** (período sem dados) |
| `tipos_unidade` | 2 | 901 "teste – atenção básica" e 902 "teste – urgência" |
| `municipios` | 20 | nomes fictícios; população sorteada de 2 mil a 400 mil (semente fixa) |
| `bairros` | 28 | 1 a 3 por município, nomes como "Centro Teste" |
| `unidades` | 66 | 2 por município comum, de tipos variados, e 30 UBS no município "Lotado" |
| `contagens_carga` | 1.440 | 20 municípios × 6 categorias × 12 meses, com pequena variação de um mês para outro |

Casos de borda: município **sem nenhuma unidade**; município com **valor muito alto** (30 UBS para 2 mil habitantes = 150 por 10 mil); município com **população vazia**; **mês sem dados** na série; 2 unidades **sem coordenadas** ("sem localização no mapa"); 11 unidades **sem bairro**.
