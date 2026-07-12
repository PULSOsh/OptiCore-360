# OptiCore 360 Production Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar o OptiCore 360 demonstrativo em `https://opticore.pulsosh.cloud`, com frontend, API e banco SQLite mockado sob uma única origem HTTPS.

**Architecture:** O build React será servido pelo Express em um único contêiner Docker. O Express manterá `/api` e `/health`, entregará os arquivos estáticos e fará fallback do SPA. O SQLite ficará em um volume persistente; o Traefik do Dokploy será a única entrada web.

**Tech Stack:** React, Vite, TypeScript, Express 5, Prisma/SQLite, Docker multi-stage, Dokploy, Traefik, GitHub.

---

## Mapa de arquivos

- Create: `.dockerignore` — excluir dependências, builds, dados e arquivos locais do contexto Docker.
- Create: `Dockerfile` — build multi-stage do frontend e backend; imagem Node de execução.
- Create: `docker-entrypoint.sh` — inicializar o SQLite persistente apenas quando não existir.
- Create: `frontend/src/services/apiBase.ts` — origem única da API.
- Modify: `backend/package.json` — scripts `build` e `start` corretos.
- Modify: `backend/src/app.ts` — APIs, health check, arquivos estáticos e fallback SPA.
- Modify: `frontend/src/pages/CRM.tsx`, `Dashboard.tsx`, `Catalog.tsx`, `MyPerformance.tsx`, `NewLens.tsx`, `Team.tsx` — remover URLs localhost.
- Modify: `frontend/src/services/customerApi.ts`, `salesApi.ts`, `scheduleApi.ts`, `repairOrderApi.ts` — usar a mesma origem em produção.
- Create: `docker-compose.opticore.yml` — definição Dokploy e volume.
- Create: `.env.opticore.example` e `docs/OPTICORE_DEPLOY.md` — operação e deploy.

## Pré-requisitos externos

1. Criar o repositório GitHub privado `opticore-360` e fornecer sua URL; não enviar token no chat.
2. Criar o registro DNS `A`: `opticore.pulsosh.cloud` para `191.96.251.124`.
3. Conectar o repositório ao Dokploy por GitHub App, deploy key ou token guardado somente no painel.

### Task 1: Tornar backend e frontend compatíveis com uma única origem

**Files:**
- Create: `frontend/src/services/apiBase.ts`
- Modify: `backend/package.json`
- Modify: `backend/src/app.ts`
- Modify: todos os arquivos listados acima que usam `http://localhost:3001`.

- [ ] Criar `apiBase.ts` com `VITE_API_URL` opcional e origem vazia por padrão.
- [ ] Substituir cada URL localhost por `apiPath('/api/...')` ou `${apiOrigin}/api`.
- [ ] Adicionar ao backend os scripts `build: tsc` e `start: node dist/src/index.js`.
- [ ] Após registrar as rotas `/api` e `/health`, servir o build React por `express.static` e fallback de SPA, sem interceptar APIs.
- [ ] Validar com `rg -n "localhost:3001" frontend/src` (nenhum resultado), `npm --prefix backend run build` e `npm --prefix frontend run build`.
- [ ] Commit: `feat: prepare OptiCore same-origin production app`.

### Task 2: Criar o contêiner de produção

**Files:**
- Create: `.dockerignore`
- Create: `Dockerfile`
- Create: `docker-entrypoint.sh`
- Create: `.env.opticore.example`

- [ ] Criar `.dockerignore` incluindo `**/node_modules`, `**/dist`, `backend/.env`, `backend/prisma/*.db`, `.git` e logs.
- [ ] Criar Dockerfile em três estágios: build frontend; build backend e Prisma Client; runtime Node não-root com `frontend/dist` em `backend/public`.
- [ ] Copiar o SQLite mockado como seed da imagem; o entrypoint deve copiá-lo para `/app/data/opticore.db` apenas se o volume ainda estiver vazio.
- [ ] Definir `DATABASE_URL=file:/app/data/opticore.db`, `PORT=3001` e health check em `/health`.
- [ ] Validar com `docker build -t opticore:local .` e `docker run --rm -p 3001:3001 -v opticore-test:/app/data opticore:local`.
- [ ] Confirmar `/`, `/api/health` e `/health`, depois reiniciar o contêiner e confirmar que o volume não foi sobrescrito.
- [ ] Commit: `build: containerize OptiCore production app`.

### Task 3: Publicar no Dokploy

**Files:**
- Create: `docker-compose.opticore.yml`
- Create: `docs/OPTICORE_DEPLOY.md`

- [ ] Definir o serviço `opticore` sem `ports:` e com volume `opticore-data:/app/data`.
- [ ] Criar a aplicação no projeto SOS do Dokploy, usando a branch `main` e build com concorrência 1.
- [ ] Adicionar `opticore.pulsosh.cloud` no Dokploy após o DNS apontar para a VPS; emitir HTTPS pelo Traefik.
- [ ] Validar externamente `https://opticore.pulsosh.cloud/`, `/health` e `/api/health`.
- [ ] Adicionar monitor HTTP no Uptime Kuma para `/health`, sem alerta por e-mail nesta fase.
- [ ] Commit: `ops: document OptiCore Dokploy deployment`.

### Task 4: Estabelecer entrega contínua

**Files:**
- Modify: `docs/OPTICORE_DEPLOY.md`

- [ ] Conectar o GitHub ao Dokploy com credencial de leitura armazenada apenas no painel.
- [ ] Configurar deploy automático somente para `main`.
- [ ] Registrar o commit SHA da primeira publicação e o processo de rollback pelo Dokploy.
- [ ] Documentar a rotina: alterar localmente, validar build, commit, push em `main`, checar `/health`.
- [ ] Commit: `docs: add OptiCore release workflow`.
