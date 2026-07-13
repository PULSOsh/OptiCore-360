# Catálogo e Tabela de Lentes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cadastrar armações, serviços e tabelas de lentes com preços finais e selecionar lentes compatíveis durante a venda.

**Architecture:** Armações permanecem em `InventoryItem`; serviços e tabelas de lentes são agregados próprios no Prisma. O backend faz o match técnico com a receita e grava o preço fotografado no `OrderItem`; React oferece uma área de catálogo e um seletor de lente na etapa de produtos.

**Tech Stack:** React, TypeScript, Tailwind, Express, Prisma e SQLite.

---

### Task 1: Modelos e validação de catálogo

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Create: `backend/src/catalog/catalog.types.ts`
- Create: `backend/src/catalog/catalog.validation.ts`
- Test: `backend/src/catalog/catalog.validation.test.ts`

- [ ] **Step 1: Escrever testes de faixa** — cobrir limites inclusivos, adição obrigatória e tratamento inativo.
- [ ] **Step 2: Confirmar falha** — `npx tsx --test src/catalog/catalog.validation.test.ts`.
- [ ] **Step 3: Criar modelos** — `ServiceCatalogItem`, `LensPriceTable` e `LensTreatmentPrice`, com preços em centavos, faixas, `requiresAddition` e `active`.
- [ ] **Step 4: Implementar validador** — rejeitar faixas invertidas, preço negativo e tratamento sem preço.
- [ ] **Step 5: Migrar e testar** — `npx prisma migrate dev --name add_lens_catalog`; rodar teste.
- [ ] **Step 6: Commit** — `git commit -m "feat: add lens price catalog model"`.

### Task 2: API de catálogo e compatibilidade

**Files:**
- Create: `backend/src/catalog/catalog.service.ts`
- Create: `backend/src/catalog/catalog.controller.ts`
- Create: `backend/src/catalog/catalog.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/src/catalog/catalog.validation.test.ts`

- [ ] **Step 1: Escrever casos de match** — ambos os olhos dentro/fora da faixa, adição ausente e tabela desativada.
- [ ] **Step 2: Implementar CRUD** — serviços e tabela/tratamentos, com `VALIDATION_ERROR`, `NOT_FOUND` e `CONFLICT`.
- [ ] **Step 3: Implementar `POST /api/catalog/lenses/match`** — receber receita, arredondar a 0,25 e devolver tratamentos ativos compatíveis e razões de bloqueio.
- [ ] **Step 4: Registrar rotas** — `/api/catalog/services` e `/api/catalog/lenses`.
- [ ] **Step 5: Validar** — testes e `npm exec tsc -- --noEmit` no backend.
- [ ] **Step 6: Commit** — `git commit -m "feat: add lens catalog API"`.

### Task 3: Garantir seleção segura na venda

**Files:**
- Modify: `backend/src/sales/sales.validation.ts`
- Modify: `backend/src/sales/sales.service.ts`
- Modify: `backend/src/sales/sales.types.ts`
- Test: `backend/src/sales/sales.validation.test.ts`

- [ ] **Step 1: Escrever teste de lente incompatível** — payload `LENS` sem receita ou tratamento inativo retorna `LENS_NOT_COMPATIBLE`.
- [ ] **Step 2: Estender payload** — aceitar `lensTableId` e `lensTreatmentId` no item de lente.
- [ ] **Step 3: Revalidar no serviço** — executar match na transação, substituir descrição/preço pelo tratamento escolhido e persistir a fotografia em `OrderItem`.
- [ ] **Step 4: Rodar testes** — testes de vendas e TypeScript.
- [ ] **Step 5: Commit** — `git commit -m "feat: validate lens pricing in sales"`.

### Task 4: Área administrativa de catálogo

**Files:**
- Create: `frontend/src/pages/Catalog.tsx`
- Create: `frontend/src/catalog/LensPriceTableForm.tsx`
- Create: `frontend/src/services/catalogApi.ts`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Layout.tsx`

- [ ] **Step 1: Criar contratos e API tipada** para serviços, tabelas, tratamentos e match.
- [ ] **Step 2: Construir `/catalog`** — abas Armações, Serviços e Tabela de lentes com busca/filtros.
- [ ] **Step 3: Criar formulário em página própria** — dados técnicos e editor de tratamentos/preços, seguindo o padrão do cadastro de cliente.
- [ ] **Step 4: Adicionar navegação** para Catálogo em Inteligência/Configurações.
- [ ] **Step 5: Rodar `npm run build`** no frontend.
- [ ] **Step 6: Commit** — `git commit -m "feat: add catalog management pages"`.

### Task 5: Seletor de lentes no compositor de venda

**Files:**
- Modify: `frontend/src/sales/SaleStepPanels.tsx`
- Modify: `frontend/src/sales/SaleComposerPage.tsx`
- Modify: `frontend/src/sales/salesForm.types.ts`

- [ ] **Step 1: Carregar receita e chamar match** quando o cliente e a receita estiverem definidos.
- [ ] **Step 2: Exibir sugestões compatíveis** com produto, faixa, índice, tratamento e preço final.
- [ ] **Step 3: Adicionar item LENS fotografado** e explicar incompatibilidades sem permitir seleção.
- [ ] **Step 4: Testar fluxo** com receita válida, sem adição e fora da faixa.
- [ ] **Step 5: Rodar builds** frontend/backend.
- [ ] **Step 6: Commit** — `git commit -m "feat: select priced compatible lenses in sales"`.
### Plan review corrections

- [ ] In Task 2, aggregate active `ServiceCatalogItem` with inventory in `/api/sales/catalog`, returning category, price and warranty.
- [ ] In Task 4, manage active services in the catalog UI.
- [ ] In Task 5, allow adding an active service as a normal photographed `SERVICE` item.
- [ ] In Task 2, add a catalog query mode that returns matching and non-matching active lens rows with structured incompatibility reasons.
- [ ] In Task 5, add searchable full lens results; incompatible cards show the reason and have no add action.
