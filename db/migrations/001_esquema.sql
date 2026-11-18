-- 001: esquema inicial da Bússola SUS.
-- Só dados públicos e agregados. Toda tabela tem is_teste para separar dado fictício de dado real.

-- Cada carga de dados (IBGE ou CNES) vira uma linha aqui: é assim que a tela sabe a "data da última atualização".
create table cargas (
  id                    serial primary key,
  fonte                 text not null,          -- 'cnes', 'ibge_municipios', 'ibge_populacao'...
  url                   text not null,
  arquivo_modificado_em timestamptz,            -- Last-Modified do arquivo baixado (quando existir)
  coletado_em           timestamptz not null default now(),
  linhas_lidas          integer not null default 0,
  linhas_gravadas       integer not null default 0,
  sem_coordenadas       integer not null default 0,
  is_teste              boolean not null default false
);

-- Municípios do RJ (IBGE). O id é o código IBGE de 7 dígitos.
create table municipios (
  id              integer primary key,
  nome            text not null,
  nome_busca      text not null,                -- minúsculo e sem acento, para a busca
  lat             double precision,             -- centroide (IBGE Malhas)
  lon             double precision,
  populacao       integer,                      -- Censo 2022
  populacao_ano   integer,
  populacao_estimada     integer,               -- estimativa mais recente, só referência
  populacao_estimada_ano integer,
  carga_id        integer references cargas(id),
  is_teste        boolean not null default false
);
create index municipios_nome_busca_idx on municipios (nome_busca);

-- Tipos de unidade do CNES (TP_UNIDADE) e a categoria simples usada no app.
create table tipos_unidade (
  id         integer primary key,
  descricao  text not null,
  categoria  text not null check (categoria in ('ubs', 'upa', 'hospital', 'caps', 'policlinica', 'outros')),
  is_teste   boolean not null default false
);

-- Bairros (preenchido no desafio extra, etapa 10).
create table bairros (
  id            serial primary key,
  municipio_id  integer not null references municipios(id),
  nome          text not null,
  nome_busca    text not null,
  lat           double precision,
  lon           double precision,
  is_teste      boolean not null default false,
  unique (municipio_id, nome_busca)
);

-- Estabelecimentos de saúde ativos do RJ (CNES), só os tipos de interesse e sem colunas pessoais.
create table unidades (
  id                    serial primary key,
  cnes                  text not null unique,
  nome                  text not null,
  nome_busca            text not null,
  tipo_id               integer not null references tipos_unidade(id),
  municipio_id          integer not null references municipios(id),
  bairro_id             integer references bairros(id),
  logradouro            text,
  numero                text,
  bairro                text,
  cep                   text,
  telefone              text,
  lat                   double precision,       -- nulo = "sem localização no mapa"
  lon                   double precision,
  tem_localizacao       boolean not null,
  turno                 text,
  atende_sus            boolean not null,       -- CO_AMBULATORIAL_SUS = 'SIM'
  natureza_publica      boolean not null,       -- natureza jurídica começa com 1 (administração pública)
  st_ambulatorial       boolean not null,
  st_hospitalar         boolean not null,
  st_centro_cirurgico   boolean not null,
  st_centro_obstetrico  boolean not null,
  st_neonatal           boolean not null,
  eh_maternidade        boolean not null,       -- regra derivada, ver scripts/lib/normalizar.ts
  carga_id              integer references cargas(id),
  is_teste              boolean not null default false
);
create index unidades_municipio_idx on unidades (municipio_id);
create index unidades_municipio_tipo_idx on unidades (municipio_id, tipo_id);
