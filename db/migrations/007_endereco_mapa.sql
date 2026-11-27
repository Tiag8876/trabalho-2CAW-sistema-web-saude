-- Endereço que acompanha o lugar escolhido como pin (Overture Maps) para as unidades cujo pin foi conferido no próprio prédio.
-- O endereço do CNES continua guardado em logradouro/numero/bairro/cep; estes campos só servem para mostrar o endereço que bate com o pin.
alter table unidades add column if not exists rua_mapa text, add column if not exists cep_mapa text;
