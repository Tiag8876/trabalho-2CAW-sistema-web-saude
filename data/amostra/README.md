# Amostras reais (plano B)

Coletadas em **18/11/2026** com `curl` a partir da máquina de desenvolvimento. São respostas reais, sem edição, exceto onde indicado (remoção de campos pessoais).

| Arquivo | URL | Nível | Observação |
|---|---|---|---|
| `ibge_municipios_rj.json` | `https://servicodados.ibge.gov.br/api/v1/localidades/estados/33/municipios` | A | 92 municípios |
| `ibge_malha_metadados_rj_municipios.json` | `https://servicodados.ibge.gov.br/api/v3/malhas/estados/33/metadados?intrarregiao=municipio` | A | centroide e área de cada município |
| `ibge_populacao_censo2022_rj.json` | `https://servicodados.ibge.gov.br/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[N3[33]]` | A | população residente, Censo 2022 |
| `ibge_populacao_estimada_rj.json` | `https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6[N3[33]]` | A | estimativa mais recente (2026) |
| `sidra_4709_rj.json` | `https://apisidra.ibge.gov.br/values/t/4709/n6/in%20n3%2033/v/93/p/2022` | A | mesmo dado do Censo, formato SIDRA |
| `viacep_20040020.json` | `https://viacep.com.br/ws/20040020/json/` | A (não governamental) | sem coordenadas |
| `viacep_inexistente.json` | `https://viacep.com.br/ws/00000000/json/` | A (não governamental) | CEP inexistente: status 200 com `{"erro":"true"}` |
| `brasilapi_cep_20040020.json` | `https://brasilapi.com.br/api/cep/v2/20040020` | A (não governamental) | traz latitude e longitude |
| `cnes_api_tipounidades.json` | `https://apidadosabertos.saude.gov.br/cnes/tipounidades` | A | tabela de tipos de unidade |
| `cnes_api_estabelecimentos_rj.json` | `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_uf=33&status=1&limit=20&offset=0` | A | **removidos**: razão social, CNPJ e e-mail |
| `ibge_malha_rj_municipios.json` | `https://servicodados.ibge.gov.br/api/v3/malhas/estados/33?formato=application/vnd.geo%2Bjson&qualidade=intermediaria&intrarregiao=municipio` | A | contorno (GeoJSON) dos 92 municípios, coletado em 20/11/2026 |
| `cnes_resumo_rj.json` | gerado do banco por `npm run amostras:gerar` | C (derivado) | totais de unidades por tipo no estado, a partir da carga real do CNES |
| `unidades_rj.json` | gerado do banco por `npm run amostras:gerar` | C (derivado) | ficha pública de cada unidade (nome, tipo, endereço, CEP, telefone, turno, serviços, coordenadas), sem razão social, CNPJ nem e-mail |
| `panorama_rj.json` | gerado do banco por `npm run amostras:gerar` | A + C (derivado) | contorno dos municípios, totais por município e coordenadas das unidades (só posição e tipo) |
| `cnes_estabelecimentos_rj_amostra.json` | `https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/CNES/cnes_estabelecimentos_csv.zip` (arquivo de 18/11/2026) | C | até 12 unidades ativas por tipo de interesse (108 no total), só colunas não pessoais |

O arquivo bruto do CNES (57 MB) fica em `data/bruto/`, que está no `.gitignore`.

### Fontes de apoio (não governamentais) usadas para posição, CEP e mapa

| Arquivo | URL e parâmetros | Para que serve | Observação |
|---|---|---|---|
| `cnefe_saude_rj_exemplo.json` | `https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/33_RJ.zip` (IBGE, **oficial**, nível C), filtro `COD_ESPECIE = 5` | pin no endereço exato (prioridade) | 3 linhas reais (UPA Cidade de Deus, Hospital Federal Cardoso Fontes, Hospital Lourenço Jorge); arquivo completo fica em `data/bruto/cnefe/` (fora do GitHub, 15.402 estabelecimentos) |
| `overture_saude_rj_exemplo.json` | bucket público `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*.parquet`, lido com DuckDB filtrando a caixa do RJ (`bbox.xmin` −44,95 a −40,90; `bbox.ymin` −23,40 a −20,70) e `taxonomy.hierarchy like 'health_care%'` | pin no prédio certo | 4 linhas reais (UPA Jacarepaguá, Cardoso Fontes, UPA Ilha do Governador, UPA Engenho de Dentro); arquivo completo em `data/geocode/overture_rj.json`, baixado em 26/11/2026 |
| `nominatim_busca_andre_rocha.json` | `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=br&street=20 ANDRE ROCHA&city=Rio de Janeiro&state=Rio de Janeiro` | conferir o endereço da unidade | resposta resumida (ponto, caixa, classe, nome); todas as consultas em `data/geocode/nominatim.json` |
| (na hora) | `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&q=<bairro>, <município>, RJ` | contorno do bairro (`/api/bairros/contorno`) | só aceita polígono a até 3 km das unidades do bairro |
| (na hora) | `https://tiles.openfreemap.org/styles/positron` (claro) e `/fiord` (escuro) | desenho do mapa | sem chave; © OpenStreetMap, OpenMapTiles |


## Fonte de apoio (não governamental): Overture Maps Places
`data/geocode/overture_rj.json` (gerado por `npm run carga:overture`, release `2026-11-18.0`, baixado em 26/11/2026) tem 29.061 lugares de saúde do RJ (nome, categoria, confiança, ponto, endereço) do bucket público `s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/`, licença CDLA-Permissive-2.0, sem chave. A `carga:conferir` usa esses lugares (confiança ≥ 0,5) para pôr o pin no próprio prédio: em 26/11/2026, 446 pins vieram da Overture, 53 do OpenStreetMap (prédio), 163 do endereço e 2.376 ficaram no ponto do CNES (1.542 confirmados perto do endereço).

## Fonte de apoio (não governamental): OpenStreetMap / Nominatim
`data/geocode/nominatim.json` guarda as respostas de `https://nominatim.openstreetmap.org/search` (1 consulta por segundo) usadas por `npm run carga:conferir` para conferir o ponto de cada unidade contra o endereço escrito. Resultado em 21/11/2026 (3.038 unidades): 1.821 pontos do CNES confirmados, 235 pins movidos para o endereço (marcados `localizacao_origem = "endereco"`), 209 longe mas sem prova de que o endereço achado fica no bairro do cadastro (fica o CNES) e 773 endereços não encontrados (fica o CNES). Dados © colaboradores do OpenStreetMap (ODbL).
