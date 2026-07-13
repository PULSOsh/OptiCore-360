# Central de OS e Consertos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar `/os` em uma central persistida de OS de conserto, com fluxo controlado, timeline e leitura unificada de OS de venda.

**Architecture:** Consertos serao um agregado Prisma proprio (`RepairOrder`), separado de `Order` para nao misturar regras de reparo e venda. Um router de reparos fornece escrita transacional e um endpoint de leitura unificada normaliza consertos e vendas para a central React; a simulacao atual sera extraida como componente reutilizavel dentro da ficha.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS, Express 5, Prisma 6, SQLite.

---

## File structure

- Create: `backend/src/repair/repair.types.ts` — constantes, tipos de entrada e erro de dominio.
- Create: `backend/src/repair/repair.validation.ts` — validacao sem dependencias HTTP.
- Create: `backend/src/repair/repair.service.ts` — regras, transacoes, serializacao e leitura unificada.
- Create: `backend/src/repair/repair.controller.ts` — handlers Express e mapeamento de erros.
- Create: `backend/src/repair/repair.routes.ts` — rotas da API.
- Create: `backend/src/repair/repair.validation.test.ts` — testes unitarios de regras de entrada/transicao.
- Modify: `backend/prisma/schema.prisma` — `RepairOrder`, `RepairOrderEvent` e relacoes com `Customer`.
- Modify: `backend/src/app.ts` — registrar router de reparos e `GET /api/os`.
- Create: `frontend/src/repair/repairOrder.types.ts` — contrato da UI e rotulos de status.
- Create: `frontend/src/services/repairOrderApi.ts` — chamadas tipadas para a API.
- Create: `frontend/src/repair/LensSimulator.tsx` — simulador extraido de `OSValidator`.
- Create: `frontend/src/repair/RepairOrderForm.tsx` — formulario de criacao/edicao.
- Create: `frontend/src/repair/RepairOrderTimeline.tsx` — eventos da OS.
- Create: `frontend/src/repair/RepairOrderBoard.tsx` — quadro com acoes por menu.
- Create: `frontend/src/repair/RepairOrderList.tsx` — lista responsiva.
- Create: `frontend/src/pages/RepairOrderDetail.tsx` — ficha de conserto.
- Modify: `frontend/src/pages/OSValidator.tsx` — substituir pela central `OSPage` ou renomear para `OSPage.tsx`.
- Modify: `frontend/src/App.tsx` — rotas de nova OS e detalhe.

### Task 1: Modelar persistencia de consertos

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Test: `backend/src/repair/repair.validation.test.ts`

- [ ] **Step 1: Escrever o teste de contrato de status e transicao**

```ts
expect(canTransition('RECEIVED', 'ANALYSIS')).toBe(true);
expect(canTransition('RECEIVED', 'IN_PROGRESS')).toBe(false);
expect(canTransition('READY_FOR_PICKUP', 'DELIVERED')).toBe(true);
```

- [ ] **Step 2: Executar o teste para confirmar a falha**

Run: `npx tsx --test src/repair/repair.validation.test.ts`
Expected: FAIL porque o modulo de reparo ainda nao existe.

- [ ] **Step 3: Criar os modelos e migracao Prisma**

Adicionar `RepairOrder` com numero unico, dados de recebimento/orcamento/entrega, `customerId` e indices de `status` e `expectedReadyAt`; adicionar `RepairOrderEvent` com estado anterior/posterior e relacao em cascata. Acrescentar as relacoes inversas em `Customer`. Executar `npx prisma migrate dev --name add_repair_orders` e `npx prisma generate` no diretorio `backend`.

- [ ] **Step 4: Criar tipos e validacao minima**

Em `repair.types.ts`, definir `REPAIR_STATUS`, `REPAIR_ITEM_TYPE` e `RepairDomainError`. Em `repair.validation.ts`, exportar `canTransition`, com a matriz estrita definida na especificacao, e validadores que rejeitam cliente, item, defeito e motivo de cancelamento ausentes.

- [ ] **Step 5: Executar o teste novamente**

Run: `npx tsx --test src/repair/repair.validation.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations backend/src/repair
git commit -m "feat: add repair order domain model"
```

### Task 2: Implementar API transacional de consertos

**Files:**
- Create: `backend/src/repair/repair.service.ts`
- Create: `backend/src/repair/repair.controller.ts`
- Create: `backend/src/repair/repair.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/src/repair/repair.validation.test.ts`

- [ ] **Step 1: Escrever testes para regras de operacao**

Cobrir pelo menos: `IN_PROGRESS` sem aprovacao retorna `INVALID_TRANSITION`; `DELIVERED` fora de `READY_FOR_PICKUP` falha; `CANCELLED` sem motivo falha.

- [ ] **Step 2: Confirmar que os novos testes falham**

Run: `npx tsx --test src/repair/repair.validation.test.ts`
Expected: FAIL para as regras ainda nao implementadas.

- [ ] **Step 3: Implementar `repair.service.ts`**

Implementar `listRepairOrders`, `getRepairOrder`, `createRepairOrder`, `updateRepairOrder`, `approveRepairOrder` e `transitionRepairOrder`. Cada escrita deve usar `prisma.$transaction`, gravar `RepairOrderEvent` e chamar `createTimelineEvent` com `sourceType: 'RepairOrder'`. Gerar numero em formato `OS-YYYY-####` com verificacao de unicidade/repeticao. Retornar erros de dominio com `VALIDATION_ERROR`, `INVALID_TRANSITION`, `NOT_FOUND` ou `CONFLICT`.

- [ ] **Step 4: Expor handlers e rotas**

Registrar `GET/POST /api/repair-orders`, `GET/PATCH /api/repair-orders/:id`, `POST /:id/approve`, `POST /:id/transition`. Em `app.ts`, montar o router antes de qualquer rota parametrizada de pedidos.

- [ ] **Step 5: Executar testes e typecheck**

Run: `npx tsx --test src/repair/repair.validation.test.ts; npx tsc --noEmit`
Expected: PASS, sem erro TypeScript.

- [ ] **Step 6: Commit**

```bash
git add backend/src/repair backend/src/app.ts
git commit -m "feat: add repair order API"
```

### Task 3: Criar a leitura unificada da central

**Files:**
- Modify: `backend/src/repair/repair.service.ts`
- Modify: `backend/src/repair/repair.controller.ts`
- Modify: `backend/src/repair/repair.routes.ts`
- Test: `backend/src/repair/repair.validation.test.ts`

- [ ] **Step 1: Escrever testes para normalizacao de origem**

Criar casos para `RepairOrder` como `origin: 'REPAIR'` e `Order` com `osNumber` como `origin: 'SALE'`; garantir que ordem sem `osNumber` nao aparece. Cobrir o mapa `QUOTE -> ORCAMENTO`, `IN_PRODUCTION -> EM_PRODUCAO` e `READY -> PRONTO`.

- [ ] **Step 2: Executar os testes para confirmar falha**

Run: `npx tsx --test src/repair/repair.validation.test.ts`
Expected: FAIL por falta do serializador unificado.

- [ ] **Step 3: Implementar `listUnifiedOrders`**

Aceitar `search`, `origin`, `status`, `responsible`, `from` e `to`. Normalizar os campos compartilhados (`id`, `origin`, `number`, `customer`, `summary`, `status`, `expectedAt`, `amountCents`) e expor `editable: true` somente a consertos. Aplicar o mapa de status de vendas definido na especificacao. Calcular metricas apenas sobre `REPAIR`: abertas, aguardando aprovacao, prontas e atrasadas por `expectedReadyAt` anterior ao inicio do dia local.

- [ ] **Step 4: Publicar `GET /api/os`**

Fazer o handler chamar `listUnifiedOrders` e retornar `{ items, metrics }`. Preservar os filtros por origem e garantir que o endpoint nunca reutilize handlers de escrita de `Order`.

- [ ] **Step 5: Rodar testes e typecheck**

Run: `npx tsx --test src/repair/repair.validation.test.ts; npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/repair
git commit -m "feat: add unified OS read model"
```

### Task 4: Criar contratos e cliente de API no frontend

**Files:**
- Create: `frontend/src/repair/repairOrder.types.ts`
- Create: `frontend/src/services/repairOrderApi.ts`
- Test: build frontend

- [ ] **Step 1: Definir os tipos de UI antes dos componentes**

Criar `RepairOrderStatus`, `UnifiedOrder`, `RepairOrderDetail`, `RepairOrderEvent`, `UnifiedOSMetrics` e `RepairOrderPayload`. Exportar rotulos PT-BR e uma funcao de formatacao de moeda/datas compartilhada.

- [ ] **Step 2: Implementar chamadas HTTP com erros normalizados**

Seguir o padrao de `salesApi.ts`: configurar base URL, ler corpo de erro e exportar `listOS`, `getRepairOrder`, `createRepairOrder`, `updateRepairOrder`, `approveRepairOrder` e `transitionRepairOrder`.

- [ ] **Step 3: Executar build para confirmar integracao de tipos**

Run: `npm run build`
Expected: PASS no diretorio `frontend`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/repair/repairOrder.types.ts frontend/src/services/repairOrderApi.ts
git commit -m "feat: add repair order frontend contracts"
```

### Task 5: Construir central de OS responsiva

**Files:**
- Modify: `frontend/src/pages/OSValidator.tsx`
- Create: `frontend/src/repair/RepairOrderBoard.tsx`
- Create: `frontend/src/repair/RepairOrderList.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Extrair o simulador de lentes para `LensSimulator.tsx`**

Mover as funcoes de calculo e canvas atuais sem alterar o resultado visual. O componente recebe valores iniciais opcionais e permanece inacessivel como pagina principal.

- [ ] **Step 2: Montar `OSPage`**

Substituir a tela atual por metricas, busca, filtros de origem/status/responsavel/periodo e alternancia lista/quadro. Carregar `GET /api/os` no `useEffect`, apresentar estado vazio, carregamento e falha recuperavel com `FloatingNotice`.

- [ ] **Step 3: Implementar quadro e lista sem drag-and-drop**

No quadro, exibir somente consertos agrupados por status e usar botao/menu para abrir a proxima acao permitida. Na lista, exibir ambas as origens e sinalizar OS de venda como somente leitura. Cartoes devem usar texto junto da cor de status e links para a ficha correta.

- [ ] **Step 4: Adicionar rota de nova OS**

Adicionar `/os/new` e `/os/:repairOrderId` em `App.tsx`, mantendo `/os` como central. Atualizar a navegacao sem criar uma segunda entrada lateral.

- [ ] **Step 5: Validar build e responsividade estrutural**

Run: `npm run build`
Expected: PASS. Verificar manualmente as larguras de 390 px, 768 px e 1440 px, sem rolagem horizontal da pagina.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/OSValidator.tsx frontend/src/repair frontend/src/App.tsx
git commit -m "feat: build repair order operations center"
```

### Task 6: Implementar ficha, aprovacoes e historico

**Files:**
- Create: `frontend/src/pages/RepairOrderDetail.tsx`
- Create: `frontend/src/repair/RepairOrderForm.tsx`
- Create: `frontend/src/repair/RepairOrderTimeline.tsx`
- Create: `frontend/src/repair/LensSimulator.tsx`

- [ ] **Step 1: Criar formulario de recebimento com validacao local**

Campos obrigatorios: cliente, tipo de item, descricao e defeito. Campos opcionais: estado de entrada, diagnostico, responsavel, prazo e observacoes. Mostrar erros junto aos rotulos e preservar valores em falha da API.

- [ ] **Step 2: Implementar acoes condicionais da ficha**

Exibir aprovacao/dispensa no estado `AWAITING_APPROVAL`; bloquear visualmente inicio sem aprovacao; exigir motivo no cancelamento; exibir entrega apenas em `READY_FOR_PICKUP`. Recarregar ficha e central apos toda acao bem-sucedida.

- [ ] **Step 3: Exibir timeline e simulador tecnico**

Ordenar `RepairOrderEvent` por data, incluir autor/descricao/status e renderizar `LensSimulator` em secao expansivel. A simulacao nao grava nem altera a OS.

- [ ] **Step 4: Executar validacao final**

Run: `npm run build` em `frontend` e `npx tsc --noEmit` em `backend`.
Expected: PASS.

- [ ] **Step 5: Testar os criterios de aceite manualmente**

Criar conserto, aprovar, avancar por todas as etapas, entregar, tentar transicao invalida, cancelar outra OS com motivo e confirmar que OS de venda aparece sem acoes de reparo.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/RepairOrderDetail.tsx frontend/src/repair
git commit -m "feat: add repair order detail workflow"
```