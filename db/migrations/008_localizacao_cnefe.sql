-- O pin pode vir também do CNEFE (IBGE, Censo 2022): endereço com coordenada medida em campo. Fonte oficial, tem prioridade.
alter table unidades drop constraint if exists unidades_localizacao_origem_check;
alter table unidades add constraint unidades_localizacao_origem_check check (localizacao_origem in ('cnes', 'endereco', 'estabelecimento', 'overture', 'cnefe'));
