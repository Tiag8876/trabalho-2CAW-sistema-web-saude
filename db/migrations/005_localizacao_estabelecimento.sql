-- O pin também pode vir do próprio estabelecimento achado pelo nome no OpenStreetMap (mais preciso que a rua do endereço).
alter table unidades drop constraint if exists unidades_localizacao_origem_check;
alter table unidades add constraint unidades_localizacao_origem_check check (localizacao_origem in ('cnes', 'endereco', 'estabelecimento'))
