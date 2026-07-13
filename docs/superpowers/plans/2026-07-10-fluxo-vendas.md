# Fluxo Completo de Vendas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir uma central comercial e um compositor responsivo para orçamento, venda rápida, pagamento parcelado e geração de OS.

**Architecture:** `Order` será evoluído sem remover os campos legados e ganhará relações focadas em itens, pagamentos, parcelas e dados ópticos. O frontend separará contratos, API, estado do formulário, stepper e páginas, mantendo `/sales` como central e `/sales/new` como fluxo guiado.

**Tech Stack:** React 19, React Router 7, TypeScript 6, Tailwind CSS, Express 5, Prisma 6 e SQLite.

---

## Estrutura de arquivos

- Modify: `backend/prisma/schema.prisma` — agregado comercial e novas relações.
- Create: `backend/src/sales/sales.types.ts` — constantes e DTOs de entrada.
- Create: `backend/src/sales/sales.validation.ts` — normalização e regras financeiras.
- Create: `backend/src/sales/sales.service.ts` — transações, número comercial, OS e timeline.
- Create: `backend/src/sales/sales.controller.ts` — handlers HTTP.
- Create: `backend/src/sales/sales.routes.ts` — rotas específicas do módulo.
- Modify: `backend/src/app.ts` — registrar o novo router sem quebrar endpoints existentes.
- Modify: `frontend/src/types/index.ts` — contratos comerciais compartilhados na aplicação.
- Create: `frontend/src/services/salesApi.ts` — acesso tipado à API.
- Create: `frontend/src/sales/salesForm.types.ts` — rascunho e constantes do compositor.
- Create: `frontend/src/sales/SalesStepper.tsx` — progresso responsivo.
- Create: `frontend/src/sales/SaleComposerPage.tsx` — formulário guiado e resumo.
- Modify: `frontend/src/pages/Sales.tsx` — central comercial, filtros e pipeline aprimorado.
- Modify: `frontend/src/App.tsx` — rota `/sales/new`.

### Task 1: Evoluir o domínio comercial

- [ ] **Step 1:** Adicionar campos compatíveis e modelos `OrderItem`, `OrderPayment`, `OrderInstallment` e `OrderOpticalLink` ao Prisma.
- [ ] **Step 2:** Gerar o Prisma Client e aplicar a evolução ao SQLite de desenvolvimento com `npx prisma db push`.
- [ ] **Step 3:** Criar constantes de estados, categorias e métodos em `sales.types.ts` usando objetos `as const`.
- [ ] **Step 4:** Implementar validação de itens, descontos, pagamentos, parcelas e saldo em `sales.validation.ts`.
- [ ] **Step 5:** Validar o schema com `npx prisma validate`.

### Task 2: Implementar APIs de vendas

- [ ] **Step 1:** Implementar listagem detalhada e consulta individual em `sales.service.ts`.
- [ ] **Step 2:** Implementar criação transacional de orçamento ou venda, mantendo `product` e `value` legados.
- [ ] **Step 3:** Implementar conversão de orçamento, geração de OS e eventos de timeline.
- [ ] **Step 4:** Implementar mudança de status, cancelamento e motivo de perda.
- [ ] **Step 5:** Expor o catálogo do estoque e registrar `sales.routes.ts` em `app.ts`.
- [ ] **Step 6:** Executar `npx tsc --noEmit` no backend.

### Task 3: Criar contratos e API frontend

- [ ] **Step 1:** Evoluir `frontend/src/types/index.ts` com interfaces planas para venda, item, pagamento e parcela.
- [ ] **Step 2:** Criar `salesForm.types.ts` com estado inicial e constantes do fluxo.
- [ ] **Step 3:** Criar `salesApi.ts` para listar, criar, confirmar e atualizar vendas.
- [ ] **Step 4:** Tratar falhas HTTP com mensagens utilizáveis pelo formulário.

### Task 4: Construir o compositor guiado

- [ ] **Step 1:** Criar `SalesStepper.tsx` com versão horizontal e compacta.
- [ ] **Step 2:** Implementar seleção de cliente com busca e acesso ao cadastro completo.
- [ ] **Step 3:** Implementar editor de itens por categoria, catálogo e item manual.
- [ ] **Step 4:** Implementar vínculo de receita e medidas do cliente.
- [ ] **Step 5:** Implementar condições, descontos, previsão e garantias.
- [ ] **Step 6:** Implementar pagamentos combinados, entrada e geração de parcelas.
- [ ] **Step 7:** Implementar revisão, salvar orçamento e confirmar venda.
- [ ] **Step 8:** Garantir ações móveis fixas e ausência de overflow horizontal.

### Task 5: Renovar a central comercial

- [ ] **Step 1:** Substituir métricas genéricas por indicadores de conversão, ticket e valores a receber.
- [ ] **Step 2:** Adicionar busca, filtros e alternância pipeline/lista.
- [ ] **Step 3:** Exibir cartões com pagamento, previsão, vendedor e próxima ação.
- [ ] **Step 4:** Ligar os botões de nova venda e orçamento ao compositor com modo correto.
- [ ] **Step 5:** Preservar mudança de status por toque e drag and drop.

### Task 6: Validar a entrega

- [ ] **Step 1:** Executar `npm run build` no frontend.
- [ ] **Step 2:** Executar validação TypeScript do backend.
- [ ] **Step 3:** Iniciar frontend e backend e verificar criação de orçamento e venda.
- [ ] **Step 4:** Verificar `/sales` e `/sales/new` em viewport desktop e mobile.
- [ ] **Step 5:** Corrigir apenas regressões relacionadas e registrar limitações remanescentes.

## Revisão aplicada

- [x] Retomada e edição de orçamento incluídas.
- [x] saleNumber separado de osNumber e geração de OS na conversão.
- [x] Valores financeiros novos em centavos inteiros.
- [x] Router comercial substitui os handlers antigos mantendo os mesmos caminhos.
- [x] Baixa condicional, rollback transacional e devolução de estoque implementados.
- [x] Propriedade de receita e medição validada.
- [x] Build frontend, TypeScript backend e viewports 390/1440 validados.
