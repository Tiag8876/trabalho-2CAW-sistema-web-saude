-- 004: conferência da localização. Em parte das unidades o ponto cadastrado no CNES não bate com o endereço escrito.
-- Quando a conferência (npm run carga:conferir) move o pin, o ponto original do CNES fica guardado aqui.
alter table unidades add column lat_cnes double precision;
alter table unidades add column lon_cnes double precision;
-- 'cnes' = ponto do cadastro; 'endereco' = ponto achado pelo endereço no OpenStreetMap (aproximado)
alter table unidades add column localizacao_origem text not null default 'cnes' check (localizacao_origem in ('cnes', 'endereco'))
