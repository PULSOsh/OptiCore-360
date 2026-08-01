# OptiCore 360

ERP SaaS multiempresa/multiunidade para óticas, redes, filiais e franquias. Consulte `docs/00_START_HERE/MASTER_INSTRUCTION.md` antes de qualquer mudança de escopo ou domínio.

## Status

**Fase 0 — Fundação** em andamento: autenticação (registro/login com bloqueio por tentativas), modelo tenant → unidade (matriz/filial/franquia), RBAC por unidade e auditoria de ações críticas.

Próximas fases seguem `docs/06_DELIVERY/ROADMAP.md`.

## Stack

- `apps/api`: Fastify + TypeScript + Prisma (PostgreSQL).
- `apps/web`: Next.js (App Router).
- `packages/database`: schema Prisma compartilhado, permissões de sistema.
- `packages/ui`: tokens de marca (cores, raio, sombra).

## Desenvolvimento local

```bash
cp .env.example .env
pnpm install
pnpm --filter @opticore/database generate
pnpm --filter @opticore/database db push
pnpm dev
```

## Deploy

Aplicação implantada via Dokploy na VPS, com PostgreSQL, Redis e MinIO como serviços internos gerenciados. Ver `docs/06_DELIVERY/DEPLOYMENT.md`.
