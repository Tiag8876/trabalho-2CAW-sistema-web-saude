-- 002: histórico de contagens. A cada carga do CNES guardamos quantas unidades cada município tem
-- em cada categoria. Assim dá para mostrar a evolução ao longo das cargas (gráficos de tendência).
create table contagens_carga (
  carga_id      integer not null references cargas(id) on delete cascade,
  municipio_id  integer not null references municipios(id),
  categoria     text not null check (categoria in ('ubs', 'upa', 'hospital', 'caps', 'policlinica', 'maternidade')),
  quantidade    integer not null check (quantidade >= 0),
  is_teste      boolean not null default false,
  primary key (carga_id, municipio_id, categoria)
);
create index contagens_carga_municipio_idx on contagens_carga (municipio_id);
