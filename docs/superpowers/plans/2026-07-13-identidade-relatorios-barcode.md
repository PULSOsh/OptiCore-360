# Identidade, Relatórios e Barcode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Configurar identidade da loja, emitir relatórios imutáveis em PDF e vender armações por código de barras manual ou câmera.

**Architecture:** Este plano depende da autenticação do plano `2026-07-13-mobile-acesso-operacao.md`; a primeira tarefa deste plano adiciona loja/membro e injeta `request.auth.storeId` antes da autorização transversal. A identidade e os documentos ficam em módulos próprios, com snapshots auditáveis. Inventário migra com corte explícito para saldo/movimento por loja em todas as rotas de venda; o frontend oferece Settings, relatórios/etiquetas e scanner com fallback manual.

**Tech Stack:** TypeScript, Express, Prisma/SQLite, React, Tailwind, `pdfkit`, `bwip-js`, `sharp`, `multer`, `express-rate-limit`, `@zxing/browser`, BarcodeDetector, Node test runner and Vitest.

---

### Task 0: Fundação de loja e dependências

**Files:**
- Modify: `backend/package.json`, `backend/package-lock.json`, `backend/prisma/schema.prisma`, `backend/src/auth/auth.middleware.ts`, `backend/src/auth/auth.types.ts`
- Create: `backend/src/store/tenant.service.ts`, `backend/src/store/tenant.service.test.ts`

- [ ] **Step 1: Escrever testes falhos de contexto de loja**

Cobrir sessão sem membro ativo, membro em loja A tentando acessar loja B e contexto autenticado fornecendo somente `storeId` autorizado.

- [ ] **Step 2: Instalar dependências e atualizar lockfiles**

Run: `npm install pdfkit bwip-js sharp multer express-rate-limit && npm install -D @types/pdfkit @types/multer` from `backend`; `npm install @zxing/browser` from `frontend`.

- [ ] **Step 3: Implementar Store e vínculo de membro**

Adicionar `Store` e `StoreMember` (usuário, loja, papel), criar/backfill idempotente da loja padrão e membro para cada usuário existente. Estender a sessão para resolver membro ativo e preencher `request.auth.storeId`; negar requests sem contexto. Testar índices e restrição composta de membro.

- [ ] **Step 4: Rodar migração, testes e build**

Run: `npx prisma migrate dev --name add_store_tenant; npm test; npm run build` from `backend`

- [ ] **Step 5: Commit**

```powershell
git add backend/package*.json frontend/package*.json backend/prisma backend/src/auth backend/src/store
git commit -m "feat: add store tenant foundation"
```

### Task 1: Modelar loja, documento e estoque auditável

**Prerequisite:** Concluir Task 0. Todas as rotas abaixo usam `request.auth.storeId`, nunca IDs/atores recebidos do corpo.

**Files:**
- Modify: `backend/prisma/schema.prisma`, `backend/package.json`, `backend/package-lock.json`
- Create: `backend/src/store/store.service.ts`, `backend/src/store/store.service.test.ts`, `backend/src/inventory/inventory.service.ts`, `backend/src/inventory/inventory.service.test.ts`

- [ ] **Step 1: Escrever testes falhos de tenant, barcode e movimento**

Cobrir SKU por loja, barcode global com colisão/retry, imutabilidade/substituição auditada, acesso cruzado entre lojas, disputa pelo último item e movimento compensatório.

- [ ] **Step 2: Rodar e confirmar falha**

Run: `npm test -- --test-name-pattern "store|inventory"` from `backend`

- [ ] **Step 3: Implementar modelos e serviços**

Criar/backfill seguro: adicionar `storeId` nullable aos registros em escopo (cliente, pedido, OS, inventário e documentos), preencher loja padrão, validar, então tornar obrigatório. Definir explicitamente `StoreBrandVersion`, `ProductVariant`, `StoreStock`, `Barcode` (valor global único, ativo, imutável e vínculo com variante), `BarcodeReplacementAudit`, `StockMovement`, `DocumentSnapshot` e `DocumentAudit`, com FKs/índices/constraints por loja. Converter `InventoryItem.code` para SKU único composto `[storeId, sku]` preservando `OrderItem.inventoryItemId`. Definir `StoreStock` como saldo autoritativo e `StockMovement` append-only. Atualizar `createSale`, `confirmQuote`, `cancelSale` e `deleteSale` para baixa/restauração condicional idempotente na mesma transação, inclusive para item legado; cada caminho grava movimento uma vez.

- [ ] **Step 4: Rodar migração, testes e build**

Run: `npx prisma migrate dev --name add_store_documents_barcode; npm test; npm run build` from `backend`

- [ ] **Step 5: Commit**

```powershell
git add backend/prisma backend/src/store backend/src/inventory
git commit -m "feat: add store identity and auditable inventory"
```

### Task 2: Identidade da loja, upload seguro e autorização

**Files:**
- Create: `backend/src/store/store.routes.ts`, `backend/src/store/store.controller.ts`, `backend/src/store/store.validation.ts`, `backend/src/store/store.routes.test.ts`
- Modify: `backend/src/app.ts`, `frontend/src/services/apiBase.ts`

- [ ] **Step 1: Criar testes falhos de Admin, upload e IDOR**

Cobrir somente admin da loja editando identidade, upload malicioso/oversized rejeitado, logo privado, e usuário de outra loja sem acesso.

- [ ] **Step 2: Implementar endpoints e armazenamento**

Criar leitura/atualização de `/api/store/identity`, upload multipart via `multer` com limite, validação/reencode por `sharp`, armazenamento privado local configurado e download autorizado. Usar middleware de sessão/tenant do plano de acesso; nunca aceitar URL remota. Adicionar integração de acesso não autenticado/loja estrangeira para identidade, logo, vendas, OS, clientes, inventário e documentos.

- [ ] **Step 3: Rodar testes e build**

Run: `npm test; npm run build` from `backend`

- [ ] **Step 4: Commit**

```powershell
git add backend/src/store backend/src/app.ts frontend/src/services/apiBase.ts
git commit -m "feat: manage authorized store identity"
```

### Task 3: Snapshots e PDFs de venda/conserto

**Files:**
- Create: `backend/src/documents/document.service.ts`, `backend/src/documents/document.routes.ts`, `backend/src/documents/document.service.test.ts`
- Modify: `backend/src/sales/sales.service.ts`, `backend/src/repair/repair.service.ts`, `backend/src/app.ts`

- [ ] **Step 1: Escrever testes falhos de snapshot e PDF**

Cobrir snapshot no fechamento, edição posterior de loja/dados comerciais, reemissão com mesmo hash, cancelamento marcado, sanitização HTML/link, auditoria de sucesso/falha e autorização por venda/OS.

- [ ] **Step 2: Implementar geração segura**

Usar `pdfkit` para renderização determinística A4, `bwip-js` para Code 128 e texto sanitizado. Capturar snapshot imutável de todos os dados comerciais na confirmação de venda, conversão de orçamento, entrega/cancelamento de OS conforme aplicável; identificar o gatilho de término no serviço de reparo. Expor download autorizado com `no-store`, registrar auditoria sem PII e não fazer envio automático.

- [ ] **Step 3: Rodar extração/metadata de PDF e testes**

Run: `npm test -- --test-name-pattern document; npm run build` from `backend`

- [ ] **Step 4: Commit**

```powershell
git add backend/src/documents backend/src/sales/sales.service.ts backend/src/repair/repair.service.ts backend/src/app.ts
git commit -m "feat: generate immutable sale and repair reports"
```

### Task 4: Etiquetas, scanner e venda por código

**Files:**
- Create: `frontend/src/inventory/BarcodeScanner.tsx`, `frontend/src/inventory/BarcodeLabel.tsx`, `frontend/src/services/inventoryApi.ts`, `frontend/src/inventory/BarcodeScanner.test.tsx`
- Modify: `frontend/src/pages/Settings.tsx`, `frontend/src/sales/SaleComposerPage.tsx`, `frontend/src/sales/SaleStepPanels.tsx`, `frontend/src/services/salesApi.ts`

- [ ] **Step 1: Escrever testes falhos de scanner e busca manual**

Cobrir BarcodeDetector disponível, fallback `@zxing/browser`, permissão negada, código manual inválido/inativo, payload Code 128 inválido e produto encontrado entrando na venda.

- [ ] **Step 2: Implementar interface**

Adicionar formulário de identidade em Settings, etiqueta em PDF/impressão de 50 × 30 mm, 203 DPI e zona de silêncio de 10 módulos, com fixture Code 128 versionada e teste de decodificação. Na venda, abrir scanner HTTPS/permissão com BarcodeDetector e fallback ZXing, consulta manual e prévia de estoque, sem alterar saldo até confirmar.

- [ ] **Step 3: Rodar testes e build**

Run: `npm test -- --run src/inventory/BarcodeScanner.test.tsx; npm run build` from `frontend`

- [ ] **Step 4: Commit**

```powershell
git add frontend/src/inventory frontend/src/pages/Settings.tsx frontend/src/sales frontend/src/services
git commit -m "feat: scan barcodes and configure store identity"
```

### Task 5: Ações de relatório e verificação final

**Files:**
- Modify: `frontend/src/pages/Sales.tsx`, `frontend/src/pages/OSValidator.tsx`, `frontend/src/services/salesApi.ts`, `frontend/src/services/repairOrderApi.ts`
- Create: `frontend/src/reports/ReportActions.test.tsx`

- [ ] **Step 1: Escrever testes falhos para gerar/baixar relatório**

Cobrir ação de PDF autorizada, indicação de documento cancelado, falha de geração e atalhos manuais sem envio de anexo.

- [ ] **Step 2: Implementar ações de documento**

Exibir `Gerar PDF` no contexto de venda/OS; abrir/baixar arquivo e links de WhatsApp/e-mail apenas como ajuda manual, sem anexar/enviar arquivo automaticamente.

- [ ] **Step 3: Rodar suites e QA físico**

Run: `npm test; npm run build` from `backend`; `npm test -- --run; npm run lint; npm run build` from `frontend`

Validar A4 por extração de texto/metadata, etiqueta por fixture decodificável e protocolo de dispositivo documentado, desktop e 390 px, permissões e ausência de overflow. Rodar integração para acesso sem sessão/loja estrangeira em recursos existentes, corrida de venda/cancelamento e captura de snapshot em cada transição.

- [ ] **Step 4: Commit**

```powershell
git add frontend/src/pages/Sales.tsx frontend/src/pages/OSValidator.tsx frontend/src/services frontend/src/reports
git commit -m "feat: add manual report actions"
```
