-- O pin pode vir também da Overture Maps (base aberta de lugares): localizacao_origem passa a aceitar 'overture'.
alter table unidades drop constraint if exists unidades_localizacao_origem_check;
alter table unidades add constraint unidades_localizacao_origem_check check (localizacao_origem in ('cnes', 'endereco', 'estabelecimento', 'overture'));
