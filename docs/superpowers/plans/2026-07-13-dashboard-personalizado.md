# Dashboard personalizado e navegação por perfil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar um dashboard pessoal, sem barra superior, que prioriza metas de vendas para consultores e mostra agenda/tarefas do dia, com configurações no menu de perfil.

**Architecture:** O backend passa a fornecer um resumo comercial por vendedor e a agenda aceita filtro por consultor com intervalo de término exclusivo. O frontend resolve temporariamente Sofia pela lista de consultores, carrega vendas e agenda de maneira independente e compõe cards focados no dia. O `Layout` passa a controlar um menu de perfil acessível e a gaveta mobile sem cabeçalho.

**Tech Stack:** React 19, TypeScript, React Router, Tailwind CSS, Lucide, Express, Prisma, Node test runner.

---

## File structure

- `backend/package.json`: comando de testes TypeScript com `tsx`.
- `backend/src/controllers/dashboardController.ts`: contrato, limites temporais e consulta do resumo comercial filtrado.
- `backend/src/controllers/dashboardController.test.ts`: testes puros de cálculo/período do dashboard.
- `backend/src/schedule/schedule.service.ts`: helper puro de filtro, agenda por consultor e limite superior exclusivo.
- `backend/src/schedule/schedule.controller.ts`: leitura de `consultantId` na query.
- `backend/src/schedule/schedule.service.test.ts`: teste do filtro de consulta construído para agenda.
- `frontend/package.json`, `frontend/vitest.config.ts`, `frontend/src/test/setup.ts`: runner React com jsdom.
- `frontend/src/dashboard/activeUser.ts`: identidade temporária e resolução de Sofia pelo nome.
- `frontend/src/services/dashboardApi.ts`: DTO tipado e requisição do resumo comercial.
- `frontend/src/dashboard/dashboard.utils.ts`: seleção de agenda/tarefas e formatação temporal testável.
- `frontend/src/dashboard/dashboard.utils.test.ts`: cenários de agenda, tarefas e métricas nulas.
- `frontend/src/pages/Dashboard.tsx`: nova composição visual e carregamentos independentes.
- `frontend/src/components/Layout.tsx`: remoção do topo, menu de perfil e foco da gaveta.
- `frontend/src/pages/Calendar.tsx`: leitura de `type=TASK` ao abrir pela rota de tarefas.

### Task 1: Definir e testar o contrato comercial por consultor

**Files:**
- Modify: `backend/package.json`
- Modify: `backend/package-lock.json`
- Modify: `backend/src/controllers/dashboardController.ts`
- Create: `backend/src/controllers/dashboardController.test.ts`

- [ ] **Step 1: Configurar testes TypeScript e data/hora do backend**

Adicionar `tsx`, `luxon` e `@types/luxon`; trocar o script placeholder por `"test": "tsx --test src/**/*.test.ts"`.

- [ ] **Step 2: Escrever testes unitários falhos para período e cálculos**

```ts
test('calcula o mês de Fortaleza sem dividir por zero', () => {
  const result = summarizeSellerOrders([], 0, new Date('2026-07-13T15:00:00Z'));
  assert.equal(result.goal, null);
  assert.equal(result.sales.ticketAverageCents, 0);
});

test('considera apenas pedidos elegíveis do vendedor no mês', () => {
  // CONFIRMED, IN_PRODUCTION, READY e DELIVERED entram; outros não.
});

test('gera limites diário e mensal exclusivos em America/Fortaleza', () => {
  // Não deve depender do timezone da máquina que executa o teste.
});
```

- [ ] **Step 3: Executar o teste para confirmar a falha**

Run: `npm test -- --test-name-pattern dashboard` from `backend`

Expected: FAIL porque o helper exportado ainda não existe.

- [ ] **Step 4: Implementar helpers puros e DTO filtrado**

```ts
export type ConsultantDashboard = {
  user: { id: string; name: string; role: string };
  sales: { monthlyCents: number; todayCents: number; ticketAverageCents: number; commissionCents: number; eligibleOrderCount: number };
  goal: { monthlyTargetCents: number; progressPercent: number } | null;
};
```

Exportar helpers puros `fortalezaRanges(now)` e `summarizeSellerOrders(...)`; calcular limites com `DateTime` em `America/Fortaleza`. Validar `consultantId`; filtrar por correspondência exata (case-sensitive) de `sellerName` com o nome persistido, status e período. Somar `totalCents`, com fallback `Math.round(value * 100)` para pedidos legados sem total. Selecionar `SalesGoal` do mesmo vendedor e mês. Sem query, manter a resposta agregada legada.

- [ ] **Step 5: Cobrir o contrato do controller**

Mockar Prisma para provar que sem query a resposta preserva `{ goals, orders }`, com `consultantId` retorna `ConsultantDashboard`, e query inválida retorna 400.

- [ ] **Step 6: Executar os testes unitários**

Run: `npm test -- --test-name-pattern dashboard` from `backend`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add backend/package.json backend/package-lock.json backend/src/controllers/dashboardController.ts backend/src/controllers/dashboardController.test.ts
git commit -m "feat: add consultant dashboard summary"
```

### Task 2: Filtrar agenda por consultor e intervalo correto

**Files:**
- Modify: `backend/src/schedule/schedule.service.ts`
- Modify: `backend/src/schedule/schedule.controller.ts`
- Create: `backend/src/schedule/schedule.service.test.ts`

- [ ] **Step 1: Criar teste falho para um helper puro de filtros**

Criar/exportar `buildAppointmentWhere(filters)` e cobrir `consultantId` no `where` e `to` com `lt`, evitando meia-noite seguinte sem depender do singleton Prisma.

- [ ] **Step 2: Rodar o teste e observar a falha**

Run: `npm test -- --test-name-pattern "agenda.*consultor"` from `backend`

Expected: FAIL porque o filtro ainda não existe e `to` usa `lte`.

- [ ] **Step 3: Implementar o helper e o filtro**

Adicionar `consultantId?: string` ao tipo de filtros, mapear `request.query.consultantId` no controller e aplicar:

```ts
date: { ...(from && { gte: new Date(from) }), ...(to && { lt: new Date(to) }) },
...(consultantId && { consultantId }),
```

- [ ] **Step 4: Rodar testes da agenda**

Run: `npm test -- --test-name-pattern agenda` from `backend`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/src/schedule/schedule.service.ts backend/src/schedule/schedule.controller.ts backend/src/schedule/schedule.service.test.ts
git commit -m "feat: filter schedule by consultant"
```

### Task 3: Preparar dados pessoais e regras da rotina no frontend

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/package-lock.json`
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/test/setup.ts`
- Create: `frontend/src/dashboard/activeUser.ts`
- Create: `frontend/src/dashboard/dashboard.utils.ts`
- Create: `frontend/src/dashboard/dashboard.utils.test.ts`
- Modify: `frontend/src/services/scheduleApi.ts`
- Create: `frontend/src/services/dashboardApi.ts`

- [ ] **Step 1: Escrever testes falhos para seleção de rotina**

```ts
test('seleciona a próxima agenda não terminal e não TASK', () => { /* ... */ });
test('retorna no máximo três tarefas abertas ordenadas por data', () => { /* ... */ });
test('ignora COMPLETED, CANCELLED e NO_SHOW', () => { /* ... */ });
```

- [ ] **Step 2: Configurar o runner de testes do frontend e confirmar falha**

Adicionar `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom` e `@testing-library/user-event`; configurar ambiente `jsdom`, setup de matchers e script `test`. Rodar `npm test -- --run dashboard.utils.test.ts` e confirmar falha antes dos helpers.

- [ ] **Step 3: Implementar resolução e helpers mínimos**

Em `activeUser.ts`, exportar `ACTIVE_USER = { name: 'Sofia Consultora', role: 'CONSULTANT' }` e resolver o registro por `listConsultants()` comparando nome normalizado. Em `dashboard.utils.ts`, exportar seleção de próxima agenda e tarefas com a lista de estados terminais. Estender `listAppointments` para aceitar `consultantId` com os filtros de intervalo. Criar `dashboardApi.ts` com o DTO `ConsultantDashboard` e `getConsultantDashboard(consultantId)` tipado, evitando `fetch` não tipado na página.

- [ ] **Step 4: Rodar os testes de utilitários**

Run: `npm test -- --run src/dashboard/dashboard.utils.test.ts` from `frontend`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/package.json frontend/package-lock.json frontend/vitest.config.ts frontend/src/test/setup.ts frontend/src/dashboard frontend/src/services/dashboardApi.ts frontend/src/services/scheduleApi.ts
git commit -m "feat: add personal dashboard data helpers"
```

### Task 4: Implementar o novo painel pessoal e responsivo

**Files:**
- Modify: `frontend/src/pages/Dashboard.tsx`

- [ ] **Step 1: Criar teste de componente falho para as três condições principais**

Cobrir: `CONSULTANT` exibe meta/métricas; perfil não vendedor exibe estado neutro; perfil indisponível não dispara requisições personalizadas; loading, vazio, erro e retry de comercial e agenda são independentes; falha da agenda não remove o card comercial, e vice-versa.

- [ ] **Step 2: Rodar o teste e confirmar falha**

Run: `npm test -- --run src/pages/Dashboard.test.tsx` from `frontend`

Expected: FAIL porque a composição e os estados separados não existem.

- [ ] **Step 3: Reescrever a composição do dashboard**

Carregar usuário, resumo comercial e agenda em estados independentes. Usar a hierarquia aprovada: saudação/data; card verde de meta para consultor; cartões de vendas do dia, comissão e ticket; lista da próxima agenda e lista de até três tarefas. Incluir retries localizados, estados vazios e atalhos para `/sales/new`, `/calendar` e `/calendar?type=TASK`. Manter o layout em uma coluna no mobile e grade progressiva em telas maiores.

- [ ] **Step 4: Rodar teste de componente e build**

Run: `npm test -- --run src/pages/Dashboard.test.tsx; npm run build` from `frontend`

Expected: PASS e build sem erros TypeScript.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/pages/Dashboard.tsx frontend/src/pages/Dashboard.test.tsx
git commit -m "feat: redesign personal dashboard"
```

### Task 5: Mover configurações para o perfil e remover o cabeçalho

**Files:**
- Modify: `frontend/src/components/Layout.tsx`
- Modify: `frontend/src/pages/Calendar.tsx`

- [ ] **Step 1: Criar testes falhos para navegação de perfil e filtro de tarefas**

Cobrir que Configurações não aparece nas seções, aparece no menu de perfil, o item Perfil é desabilitado e `aria-*` está correto; existe um gatilho móvel de 44 px fora do cabeçalho removido; clique fora e Escape fecham menu/gaveta; foco retorna ao botão de origem após seleção de rota; foco fica preso/inert enquanto a gaveta abre; scroll de fundo bloqueia; e `type=TASK` inicializa o filtro da agenda.

- [ ] **Step 2: Rodar os testes e confirmar falha**

Run: `npm test -- --run src/components/Layout.test.tsx src/pages/Calendar.test.tsx` from `frontend`

Expected: FAIL antes da remoção do header e das novas interações.

- [ ] **Step 3: Implementar navegação acessível**

Remover o `header` e compensar espaçamentos do `main`. Para mobile, renderizar fora do header removido um botão semântico fixo no início do conteúdo, com área mínima de 44 px, ícone `Menu`, `aria-expanded` e `aria-controls`; ele abre a gaveta e participa da restauração de foco. Retirar Configurações de `navSections`; criar um botão de perfil com menu `Perfil (Em breve)`, `Meu desempenho` e `Configurações`. Adicionar Escape, clique fora, bloqueio de rolagem e foco preso/inert na gaveta mobile. Fixar o cartão de perfil ao rodapé da gaveta. Em `Calendar.tsx`, ler `useSearchParams` e inicializar/sincronizar o filtro de tipo `TASK`.

- [ ] **Step 4: Rodar testes e lint/build**

Run: `npm test -- --run src/components/Layout.test.tsx src/pages/Calendar.test.tsx; npm run lint; npm run build` from `frontend`

Expected: todos PASS; lint e build concluídos sem erro.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/Layout.tsx frontend/src/pages/Calendar.tsx frontend/src/components/Layout.test.tsx frontend/src/pages/Calendar.test.tsx
git commit -m "feat: move settings into profile menu"
```

### Task 6: Verificação integrada e documentação final

**Files:**
- Modify: `docs/superpowers/specs/2026-07-13-dashboard-personalizado-design.md` (somente se a implementação exigir ajuste de contrato)

- [ ] **Step 1: Aplicar a migração Prisma, se o cliente gerado precisar ser atualizado**

Run: `npx prisma generate` from `backend`

Expected: cliente Prisma gerado sem erro; não criar migração de banco pois esta versão usa `sellerName` temporariamente.

- [ ] **Step 2: Rodar a suíte completa**

Run: `npm test` from `backend`; `npm test -- --run; npm run lint; npm run build` from `frontend`

Expected: todos os testes e verificações passam.

- [ ] **Step 3: Fazer verificação visual em desktop e mobile**

Abrir o app localmente, validar dashboard de Sofia, menu de perfil, fechamento por Escape e largura de 390 px. Se o navegador do ambiente falhar, registrar a limitação e verificar estrutura/classes responsivas por inspeção.

- [ ] **Step 4: Commit final, se houver documentação alterada**

```powershell
git add docs/superpowers/specs/2026-07-13-dashboard-personalizado-design.md
git commit -m "docs: record dashboard delivery validation"
```
