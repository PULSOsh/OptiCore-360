# Mobile, Acesso e Operação Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar autenticação segura por e-mail/senha, autorização por papel, gestão de equipe renovada, desconto percentual, agenda mobile e responsividade transversal.

**Architecture:** O backend passa a ter identidade persistida, sessão revogável e middleware de autorização aplicado em serviços/rotas. O frontend cria uma camada de sessão e rotas protegidas, depois redesenha módulos em componentes mobile-first. Descontos chegam como pontos-base e o servidor calcula os centavos autoritativos.

**Tech Stack:** React 19, React Router, TypeScript, Tailwind, Vitest, Express 5, Prisma/SQLite, `argon2`, cookies assinados, CSRF e Node test runner.

---

## File structure

- `backend/prisma/schema.prisma`: credenciais nullable/backfill-safe, relação usuário-perfil, sessão, auditoria e limites individuais/por papel.
- `backend/src/auth/*`: hash, sessão, CSRF, rate limit, autenticação e autorização.
- `backend/src/team/*`, `customer/*`, `schedule/*`, `sales/*`, `repair/*`, `catalog/*`: autorização por recurso e escopo em rota, serviço e consulta.
- `backend/src/sales/*`: pontos-base e cálculo autoritativo de desconto.
- `frontend/src/auth/*`: sessão, API, rota protegida, login e contexto disponível antes de telas administrativas.
- `frontend/src/pages/Team.tsx`: gestão mobile-first de equipe/acesso.
- `frontend/src/pages/Calendar.tsx`: agenda diária mobile e filtros recolhíveis.
- `frontend/src/sales/*`: campos de desconto percentual e prévia monetária.
- `frontend/src/components/*`: primitivas responsivas e feedback acessível reutilizáveis.

### Task 1: Persistência de identidade, sessão e bootstrap seguro

**Files:**
- Modify: `backend/prisma/schema.prisma`, `backend/package.json`, `backend/.env.opticore.example`
- Create: `backend/src/auth/auth.types.ts`, `backend/src/auth/auth.service.ts`, `backend/src/auth/auth.service.test.ts`, `backend/scripts/provisionInitialAdmin.ts`

- [ ] **Step 1: Escrever testes falhos para e-mail único, senha hash e revogação**

```ts
test('normaliza e-mail e rejeita duplicidade');
test('sessão revogada não autentica');
test('membro desativado revoga todas as sessões');
```

- [ ] **Step 2: Rodar o teste para confirmar a falha**

Run: `npm test -- --test-name-pattern auth` from `backend`

Expected: FAIL porque os modelos e serviços ainda não existem.

- [ ] **Step 3: Implementar esquema e serviços mínimos**

Adicionar campos nullable/backfill-safe de e-mail normalizado, hash Argon2 e `mustChangePassword`; converter `profileId` em relação opcional com `AccessProfile`; tornar limites de perfil/usuário nullable e adicionar fonte de limite por papel. Criar `AuthSession` (hash, expiração, revogação e índices) e `AuditLog`. Provisionar o primeiro administrador de forma idempotente por variáveis de ambiente, sem senha literal no repositório; usuários legados sem conta não autenticam até receberem e-mail/senha.

- [ ] **Step 4: Rodar migração, testes e build**

Run: `npx prisma migrate dev --name add_authentication; npm test; npm run build` locally; documentar `npx prisma migrate deploy` para produção.

Expected: PASS; nenhuma credencial no diff.

- [ ] **Step 5: Commit**

```powershell
git add backend/prisma backend/src/auth backend/scripts/provisionInitialAdmin.ts backend/package*.json backend/.env.opticore.example
git commit -m "feat: add secure user authentication foundation"
```

### Task 2: Rotas de login, sessão e autorização transversal

**Files:**
- Create: `backend/src/auth/auth.routes.ts`, `backend/src/auth/auth.controller.ts`, `backend/src/auth/auth.middleware.ts`, `backend/src/auth/auth.routes.test.ts`
- Modify: `backend/src/app.ts`, `backend/src/team/team.routes.ts`, `backend/src/customer/customer.routes.ts`, `backend/src/schedule/schedule.*.ts`, `backend/src/sales/sales.*.ts`, `backend/src/repair/*`, `backend/src/catalog/*`, `backend/src/controllers/dashboardController.ts`, `backend/src/controllers/inventoryController.ts`, `backend/src/controllers/prescriptionController.ts`

- [ ] **Step 1: Escrever testes falhos de login, CSRF e papéis**

Cobrir login genérico inválido, cookie seguro, CSRF em mutação, sessão expirada, throttle progressivo por IP/e-mail, rotação após troca/reset, auditoria de login/logout/reset/papel, `ADMIN` em equipe, bloqueio de `CONSULTANT`/`MARKETING`, e escopo próprio de vendedor.

- [ ] **Step 2: Rodar os testes e confirmar falha**

Run: `npm test -- --test-name-pattern "auth|team"` from `backend`

Expected: FAIL antes das rotas e middleware.

- [ ] **Step 3: Implementar contrato HTTP**

Adicionar `cookie-parser`; configurar CORS com `CORS_ORIGIN` explícito, `credentials: true`, cookies assinados e `COOKIE_SECURE`/domínio por ambiente. Criar `/api/auth/login`, `/logout`, `/me`, `/csrf`, troca de senha e emissão de redefinição externa; incluir rate limit, senha temporária criptográfica expirada, política de senha e rotação de sessão em reset. O segredo temporário/reset é entregue apenas pelo canal externo seguro e nunca retorna em API, log, seed, fixture, documentação ou commit. Aplicar uma política padrão `requireAuthenticated` a toda rota `/api` não pública, com allowlist explícita apenas para health, login, CSRF e estáticos; sobrepor `requireRole`/`requireScope` a CRM, agenda, vendas, dashboard, reparos, catálogo, inventário e prescrições. Cada serviço filtra o escopo próprio/equipe e bloqueia Marketing em vendas. Trocar `team.routes.ts` compacto por controller/service tipados, protegidos e sem `any`.

- [ ] **Step 4: Rodar testes e build**

Run: `npm test; npm run build` from `backend`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/auth backend/src/team backend/src/app.ts
git commit -m "feat: protect API with sessions and roles"
```

### Task 3: Login, sessão e rotas protegidas no frontend

**Files:**
- Create: `frontend/src/auth/AuthProvider.tsx`, `frontend/src/auth/authApi.ts`, `frontend/src/auth/RequireAuth.tsx`, `frontend/src/pages/Login.tsx`, `frontend/src/pages/Login.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/components/Layout.tsx`

- [ ] **Step 1: Write the failing login and redirect tests**
- [ ] **Step 2: Run `npm test -- --run src/pages/Login.test.tsx` and confirm failure**
- [ ] **Step 3: Implement provider, CSRF-aware credentialed client, protected routes, accessible login, forced-password-change and profile-aware logout**
- [ ] **Step 4: Run focused tests and `npm run build`**
- [ ] **Step 5: Commit `feat: add protected login experience`**

### Task 4: Equipe e Acesso mobile-first

**Files:**
- Modify: `frontend/src/pages/Team.tsx`, `frontend/src/App.tsx`
- Create: `frontend/src/services/teamApi.ts`, `frontend/src/pages/Team.test.tsx`

- [ ] **Step 1: Escrever testes falhos de lista, formulário e bloqueio**

Cobrir cartões mobile, rótulos Administrador/Vendedor/Marketing, criação/edição, desativação e estado sem permissão.

- [ ] **Step 2: Rodar o teste para confirmar falha**

Run: `npm test -- --run src/pages/Team.test.tsx` from `frontend`

- [ ] **Step 3: Implementar tela e API tipada**

Substituir o componente minificado por seções expansíveis de membros/perfis/metas, painel de edição acessível, feedback de rede e controles de no mínimo 44 px. Só exibir ações administrativas à sessão autorizada.

- [ ] **Step 4: Rodar testes e build**

Run: `npm test -- --run src/pages/Team.test.tsx; npm run build` from `frontend`

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/Team.tsx frontend/src/pages/Team.test.tsx frontend/src/services/teamApi.ts
git commit -m "feat: redesign team access management"
```

### Task 5: Desconto em percentual calculado no backend

**Files:**
- Modify: `backend/src/sales/sales.types.ts`, `backend/src/sales/sales.validation.ts`, `backend/src/sales/sales.validation.test.ts`, `frontend/src/sales/salesForm.types.ts`, `frontend/src/sales/SaleStepPanels.tsx`, `frontend/src/sales/SaleComposerPage.tsx`
- Create: `frontend/src/sales/discounts.test.ts`

- [ ] **Step 1: Escrever testes falhos de pontos-base e arredondamento**

Cobrir `1250` pontos-base, arredondamento de centavos, desconto de item antes do geral, 0%, 100%, e menor limite entre papel/perfil/usuário.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npm test -- --test-name-pattern discount` from `backend`; `npm test -- --run src/sales/discounts.test.ts` from `frontend`

- [ ] **Step 3: Implementar conversão e validação**

Enviar `discountBasisPoints` nos itens e na venda. No servidor/service, calcular `discountCents = round(subtotal * basisPoints / 10000)`, buscar os três limites nullable, tratar ausência como 100% e aplicar o mínimo; `0` significa bloquear. Persistir centavos e nunca usar o valor do cliente como autoridade. No frontend, usar campo `%` com prévia `R$`, recalculada em cada preço/quantidade.

- [ ] **Step 4: Rodar suites e build**

Run: `npm test; npm run build` from `backend`; `npm test -- --run src/sales/discounts.test.ts; npm run build` from `frontend`

- [ ] **Step 5: Commit**

```powershell
git add backend/src/sales frontend/src/sales
git commit -m "feat: support percentage sale discounts"
```

### Task 6: Agenda e responsividade transversal

**Files:**
- Modify: `frontend/src/pages/Calendar.tsx`, `frontend/src/pages/Calendar.test.tsx`, `frontend/src/components/PageChrome.tsx`, `frontend/src/App.css`
- Modify: `backend/src/schedule/schedule.service.ts`, `backend/src/schedule/schedule.service.test.ts`
- Create: `frontend/src/pages/MobileLayouts.test.tsx`

- [ ] **Step 1: Escrever testes falhos de agenda mobile**

Cobrir visão dia padrão em 390 px, filtros recolhíveis, tarefa distinta e preservação de `/calendar?type=TASK`.

- [ ] **Step 2: Rodar teste para confirmar falha**

Run: `npm test -- --run src/pages/Calendar.test.tsx src/pages/MobileLayouts.test.tsx` from `frontend`

- [ ] **Step 3: Implementar layout de operação**

Reorganizar Agenda em cartões por horário no mobile, filtro em drawer/painel acessível e CTA persistente. Em `schedule.service.ts`, bloquear atribuição futura a usuário desativado e sinalizar compromissos futuros para reatribuição; cobrir o fluxo. Auditar PageChrome e páginas de alto tráfego para eliminar overflow horizontal, tabelas largas e alvos menores que 44 px sem introduzir nova navegação.

- [ ] **Step 4: Rodar testes, lint e build**

Run: `npm test -- --run; npm run lint; npm run build` from `frontend`

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/Calendar.tsx frontend/src/pages/Calendar.test.tsx frontend/src/pages/MobileLayouts.test.tsx frontend/src/components/PageChrome.tsx frontend/src/App.css backend/src/schedule/schedule.service.ts backend/src/schedule/schedule.service.test.ts
git commit -m "feat: improve mobile agenda and layouts"
```

### Task 7: Verificação de segurança, browser e entrega

**Files:**
- Modify: `docs/OPTICORE_DEPLOY.md` (somente para novas variáveis de ambiente)

- [ ] **Step 1: Verificar variáveis e bootstrap sem segredo**

Documentar nomes de variáveis, sem valores: `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, `SESSION_SECRET`, `COOKIE_SECURE` e CORS permitido.

- [ ] **Step 2: Rodar suites completas**

Run: `npm test; npm run build` from `backend`; `npm test -- --run; npm run lint; npm run build` from `frontend`

- [ ] **Step 3: Fazer QA visual e de teclado em navegador**

Adicionar Playwright (ou usar navegador automatizado disponível) para validar 390 px: login, drawer/dialog, Tab, Escape, retorno de foco, erro associado e ausência de overflow horizontal. Validar também equipe, desconto e agenda em desktop.

- [ ] **Step 4: Commit final de documentação, se necessário**

```powershell
git add docs/OPTICORE_DEPLOY.md
git commit -m "docs: configure secure OptiCore authentication"
```
