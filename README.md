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

## Banco e carga dos dados

```bash
service postgresql start          # Postgres 16 local
cp .env.example .env              # DATABASE_URL do banco local
npm run db:migrar                 # cria as tabelas (pode rodar de novo, não repete)
npm run carga:ibge                # municípios, centroides e população (APIs do IBGE)
npm run carga:ibge -- --offline   # mesma carga a partir de data/amostra/ (plano B)
npm run carga:cnes -- --baixar    # baixa o CNES e grava as unidades do RJ
```
