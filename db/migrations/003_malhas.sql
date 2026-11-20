-- 003: contorno (malha) de cada município do RJ, do IBGE (API de Malhas, qualidade intermediária).
-- Usado para desenhar o mapa do estado na tela inicial e, depois, o mapa de vazios assistenciais.
create table malhas_municipio (
  municipio_id  integer primary key references municipios(id) on delete cascade,
  geometria     jsonb not null,             -- GeoJSON (Polygon ou MultiPolygon), coordenadas [lon, lat]
  qualidade     text not null,
  carga_id      integer references cargas(id),
  is_teste      boolean not null default false
);
