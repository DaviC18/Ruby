# Ruby

SaaS de atendimento e agendamento pelo WhatsApp para negócios locais e clínicas.
Produto e arquitetura: `docs/specs/2026-11-16-ruby-design.md`. Ordem das fases: `docs/plans/2026-11-16-ruby-roadmap.md`.

## Estrutura

| Pasta | O que é |
|---|---|
| `apps/api` | API Fastify: Better Auth em `/auth/*`, rotas `/v1/*`, isolamento por tenant |
| `apps/web` | Painel Next.js 16 (App Router, sem `src/`) |
| `packages/db` | Schema Drizzle 1.0 e migrações |
| `packages/shared` | Schemas Zod e constantes usados pela API e pelo web |

## Requisitos

- Node 24 e npm 11
- Docker (Postgres 16)

## Rodar localmente

```sh
npm install
cp .env.example .env       # preencha BETTER_AUTH_SECRET (32+ caracteres)
npm run db:up              # Postgres de dev (5434) e de teste (5433)
npm run db:migrate         # aplica as migrações no banco de dev
npm run dev                # API em :3333 e painel em :3000
```

`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` são opcionais fora de produção; sem eles o botão "Continuar com Google" não funciona, e o login por e-mail e senha segue normal.

## Verificar

A mesma sequência do CI (`.github/workflows/ci.yml`), com `npm run db:up` antes:

```sh
npx biome check .
npm run typecheck --workspaces --if-present
npm test --workspaces --if-present
npx -w @ruby/web playwright test
```

Os testes usam só o banco `ruby_test` (porta 5433). O Playwright sobe a API na porta 3433 e um build de produção do painel na 3100, então não interfere com o `npm run dev`. Na primeira vez, instale o navegador: `npx -w @ruby/web playwright install chromium`.

## Banco

- Gerar migração depois de mudar o schema: `npm run db:generate`
- Parar os containers: `npm run db:down`
