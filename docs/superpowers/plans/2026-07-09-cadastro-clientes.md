# Cadastro de Clientes e Dossiê Óptico Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar um cadastro de clientes em quatro etapas, com CEP automático/manual, CPF opcional, perfil óptico histórico e dossiê responsivo sem quebrar o CRM existente.

**Architecture:** O backend Express será separado em uma fábrica de aplicação testável e módulos focados de cliente, CEP e perfil óptico. O Prisma ganhará relações opcionais e eventos append-only; o frontend manterá a listagem em `CRM.tsx`, mas moverá cadastro e dossiê para rotas e componentes próprios.

**Tech Stack:** React 19, React Router, TypeScript, Tailwind CSS, Express 5, Prisma 6, SQLite, Vitest, Testing Library, Supertest e Playwright.

**Design spec:** `docs/superpowers/specs/2026-07-09-cadastro-clientes-design.md`

**Repository note:** este diretório não está inicializado como repositório Git. Os passos de commit devem ser executados somente se o projeto for colocado sob Git; até lá, cada tarefa termina com um checkpoint de testes.

---

## Estrutura de arquivos

### Backend

- Create: `backend/src/app.ts` — fábrica do Express sem abrir porta.
- Modify: `backend/src/index.ts` — apenas inicialização do servidor.
- Create: `backend/src/customer/customer.types.ts` — DTOs e constantes do domínio.
- Create: `backend/src/customer/customer.validation.ts` — normalização e validação.
- Create: `backend/src/customer/customer.service.ts` — transações e regras de cliente.
- Create: `backend/src/customer/customer.controller.ts` — adaptação HTTP.
- Create: `backend/src/customer/customer.routes.ts` — ordem estática/dinâmica das rotas.
- Create: `backend/src/address/cep.provider.ts` — contrato do provedor.
- Create: `backend/src/address/viacep.provider.ts` — implementação concreta substituível.
- Create: `backend/src/address/cep.service.ts` — timeout e resposta normalizada.
- Create: `backend/src/address/address.controller.ts` — proxy HTTP do CEP.
- Create: `backend/src/optical/optical.service.ts` — lote idempotente.
- Create: `backend/src/optical/optical.controller.ts` — endpoints ópticos.
- Create: `backend/src/timeline/timeline.service.ts` — eventos e paginação.
- Create: `backend/scripts/prepare-customer-migration.ts` — geração e teste em cópia.
- Create: `backend/scripts/apply-customer-migration.ts` — backup, cutover e rollback.
- Create: `backend/scripts/start-e2e.ts` — servidor E2E com SQLite temporário.
- Modify: `backend/src/controllers/orderController.ts` — eventos transacionais.
- Modify: `backend/src/controllers/calendarController.ts` — eventos transacionais.
- Modify: `backend/src/controllers/prescriptionController.ts` — validação sem coerção e timeline.
- Modify: `backend/prisma/schema.prisma` — novos modelos e relações.
- Modify: `backend/package.json` — scripts e dependências de teste.
- Create: `backend/vitest.config.ts`.
- Create: `backend/tests/helpers/testDatabase.ts` — Prisma isolado por execução.
- Create: `backend/tests/**/*.test.ts` — unitários, integração, migração e compatibilidade.

### Frontend

- Modify: `frontend/src/types/index.ts` — DTOs planos e discriminados.
- Create: `frontend/src/services/customerApi.ts` — cliente HTTP tipado.
- Create: `frontend/src/customer/customerForm.types.ts` — estado por etapa.
- Create: `frontend/src/customer/customerForm.validation.ts` — validação local.
- Create: `frontend/src/customer/CustomerRegistrationPage.tsx`.
- Create: `frontend/src/customer/RegistrationStepper.tsx`.
- Create: `frontend/src/customer/PersonalDataStep.tsx`.
- Create: `frontend/src/customer/AddressStep.tsx`.
- Create: `frontend/src/customer/OpticalProfileStep.tsx`.
- Create: `frontend/src/customer/RegistrationReviewStep.tsx`.
- Create: `frontend/src/customer/useRegistrationDraft.ts`.
- Create: `frontend/src/customer/CustomerDossier.tsx`.
- Create: `frontend/src/customer/CustomerTimeline.tsx`.
- Modify: `frontend/src/pages/CRM.tsx` — remover formulário simples e navegar.
- Modify: `frontend/src/App.tsx` — novas rotas.
- Modify: `frontend/package.json` — testes de componente e E2E.
- Create: `frontend/vitest.config.ts`, `frontend/playwright.config.ts`.
- Create: `frontend/src/customer/**/*.test.tsx`, `frontend/e2e/customer-registration.spec.ts`, `frontend/e2e/customer-dossier.spec.ts`, `frontend/e2e/customer-accessibility.spec.ts`.

---

### Task 1: Criar base testável e banco isolado

**Files:**
- Create: `backend/src/app.ts`
- Modify: `backend/src/index.ts`
- Modify: `backend/src/prisma.ts`
- Modify: `backend/package.json`
- Create: `backend/vitest.config.ts`
- Create: `backend/tests/helpers/testDatabase.ts`
- Create: `backend/tests/app.test.ts`

- [ ] **Step 1: Instalar infraestrutura de teste**

Run: `npm --prefix backend install -D vitest supertest @types/supertest`

Expected: dependências adicionadas sem alterar versões de produção.

- [ ] **Step 2: Configurar scripts antes do primeiro teste**

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Criar helper de SQLite temporário**

`createTestDatabase()` cria um arquivo único em `%TEMP%`, executa `prisma db push --skip-generate` com `DATABASE_URL` apontando para esse arquivo, instancia `PrismaClient({ datasourceUrl })`, e retorna `{ prisma, dispose }`. `dispose` chama `$disconnect()` e remove banco, journal e WAL. Nenhum teste recebe o cliente global de `dev.db`.

```ts
export interface TestDatabase {
  prisma: PrismaClient;
  dispose(): Promise<void>;
}
```

- [ ] **Step 4: Escrever o primeiro teste RED sem tocar no banco**

```ts
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

it('expõe health check sem abrir porta', async () => {
  const response = await request(createApp()).get('/health');
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
});
```

- [ ] **Step 5: Rodar e confirmar falha**

Run: `npm --prefix backend test -- app.test.ts`

Expected: FAIL porque `src/app.ts` ainda não existe.

- [ ] **Step 6: Extrair fábrica e injeção de dependências**

```ts
export interface AppDependencies {
  prisma?: PrismaClient;
}

export function createApp(dependencies: AppDependencies = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  registerRoutes(app, dependencies);
  return app;
}
```

`index.ts` chama `createApp({ prisma }).listen(PORT)`. Serviços novos recebem Prisma por construtor; testes sempre injetam o banco temporário.

- [ ] **Step 7: Validar checkpoint**

Run: `npm --prefix backend test -- app.test.ts`

Run: `npm --prefix backend exec -- tsc --noEmit`

Expected: PASS e TypeScript sem erros.

### Task 2: Implementar contratos, normalização e validadores

**Files:**
- Create: `backend/src/customer/customer.types.ts`
- Create: `backend/src/customer/customer.validation.ts`
- Create: `backend/tests/customer.validation.test.ts`

- [ ] **Step 1: Escrever testes de telefone, CPF e receita**

```ts
expect(normalizePhone('(85) 99999-0000')).toBe('5585999990000');
expect(validateCpf('529.982.247-25')).toBe(true);
expect(validateCpf('111.111.111-11')).toBe(false);
expect(validatePrescription({ odAxis: 181 })).toMatchObject({ odAxis: expect.any(String) });
```

- [ ] **Step 2: Confirmar falha dos testes**

Run: `npm --prefix backend test -- customer.validation.test.ts`

Expected: FAIL por exports ausentes.

- [ ] **Step 3: Criar constantes e DTOs planos**

```ts
export const MEASUREMENT_REFERENCE = { FAR: 'FAR', NEAR: 'NEAR' } as const;
export const OCCURRENCE_TYPE = { RETURN_RESULT: 'RETURN_RESULT', ADAPTATION: 'ADAPTATION', NOTE: 'NOTE' } as const;
```

Definir `CreateCustomerRequest`, `CustomerDto`, `OpticalBatchRequest`, `TimelineEventDto` e `ApiError` sem objetos aninhados inline.

- [ ] **Step 4: Implementar validação mínima**

Normalizar telefone para DDI 55, validar CPF opcional, CEP, datas, faixas e invariantes DP/DNP exatamente como na especificação.

- [ ] **Step 5: Validar checkpoint**

Run: `npm --prefix backend test -- customer.validation.test.ts`

Run: `npm --prefix backend exec -- tsc --noEmit`

Expected: PASS.

### Task 3: Preparar baseline e migração sem tocar no banco principal

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Create: `backend/prisma/migrations/20260709_baseline/migration.sql`
- Create: `backend/prisma/migrations/<timestamp>_customer_dossier/migration.sql`
- Create: `backend/scripts/prepare-customer-migration.ts`
- Create: `backend/tests/migration.test.ts`

- [ ] **Step 1: Gerar baseline do schema atual antes de editá-lo**

Run: `New-Item -ItemType Directory -Force backend/prisma/migrations/20260709_baseline`

Run: `npm --prefix backend exec -- prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script --output prisma/migrations/20260709_baseline/migration.sql`

Expected: SQL representa somente o schema existente; `dev.db` não é acessado.

- [ ] **Step 2: Escrever teste de preparação em cópia**

O teste copia `dev.db` para `%TEMP%`, marca o baseline como aplicado apenas na cópia, aplica migrations, faz backfill, roda os dois PRAGMAs e compara contagens. O teste falha se qualquer comando apontar para `prisma/dev.db`.

- [ ] **Step 3: Definir campos Prisma exatos**

Adicionar ao `Customer`: `cpf String?`, `birthDate String?`, `gender String?`, `phoneNormalized String?`, relações opcionais de endereço/perfil/reserva e listas de medidas, ocorrências, timeline e requests. `birthDate` permanece string civil `YYYY-MM-DD` para evitar conversão de fuso.

```prisma
model CustomerPhone {
  id              String   @id @default(uuid())
  phoneNormalized String   @unique
  customerId      String   @unique
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  customer        Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
}

model CustomerAddress {
  id           String   @id @default(uuid())
  customerId   String   @unique
  cep          String
  number       String
  street       String?
  complement   String?
  neighborhood String?
  city         String?
  state        String?
  customer     Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
}

model OpticalProfileRequest {
  id             String   @id @default(uuid())
  idempotencyKey String   @unique
  customerId     String
  payloadHash    String
  status         String
  leaseUntil     DateTime?
  resultJson     String?
  lastErrorCode  String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  customer       Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
}
```

Adicionar modelos completos para perfil, medição, ocorrência e timeline com os campos da especificação; adicionar `validUntil DateTime?` em `Prescription` e relação opcional de ocorrência em `Appointment`.

- [ ] **Step 4: Gerar migration de feature usando somente uma cópia**

`prepare-customer-migration.ts` cria diretório temporário, copia `dev.db`, define `DATABASE_URL` para a cópia, executa `prisma migrate resolve --applied 20260709_baseline` e então `prisma migrate dev --name customer_dossier --create-only`. O script aborta se a URL resolvida apontar para o arquivo principal.

Run: `npm --prefix backend exec -- tsx scripts/prepare-customer-migration.ts --generate`

Expected: migration nova criada e `dev.db` com hash inalterado.

- [ ] **Step 5: Implementar backfill e validações na cópia**

Para cada WhatsApp normalizado, reservar o número ao cliente mais antigo, marcar duplicados para revisão, criar eventos iniciais e calcular contagens. Rodar `PRAGMA integrity_check` e `PRAGMA foreign_key_check`.

- [ ] **Step 6: Validar preparação**

Run: `npm --prefix backend test -- migration.test.ts`

Run: `npm --prefix backend exec -- prisma validate`

Expected: PASS, `integrity_check=ok`, nenhuma violação de FK e banco principal inalterado.

### Task 3B: Executar cutover com backup e rollback

**Files:**
- Create: `backend/scripts/apply-customer-migration.ts`
- Create: `backend/backups/.gitkeep`
- Create: `backend/tests/migration-cutover.test.ts`

- [ ] **Step 1: Escrever teste de restauração**

O teste migra uma cópia, força uma falha pós-migração, restaura o backup e confirma hash, contagens e integridade iguais ao original.

- [ ] **Step 2: Implementar modo seguro de aplicação**

O script recusa execução se a porta 3001 estiver em uso, cria backup datado, testa restauração em outro arquivo, aplica `prisma migrate deploy`, executa backfill e só então roda os checks finais.

- [ ] **Step 3: Definir rollback automático**

Qualquer falha antes da confirmação final desconecta Prisma, move o banco com falha para diagnóstico e restaura o backup. O script imprime o caminho de ambos.

- [ ] **Step 4: Validar o script em cópia**

Run: `npm --prefix backend test -- migration-cutover.test.ts`

Expected: PASS sem tocar em `dev.db`.

- [ ] **Step 5: Fazer cutover somente no checkpoint de integração**

Run: `npm --prefix backend exec -- tsx scripts/apply-customer-migration.ts --apply`

Expected: servidor parado, backup criado, migrations aplicadas, checks aprovados e contagens preservadas.

### Task 4: Criar API compatível de clientes e telefone

**Files:**
- Create: `backend/src/customer/customer.service.ts`
- Create: `backend/src/customer/customer.controller.ts`
- Create: `backend/src/customer/customer.routes.ts`
- Modify: `backend/src/app.ts`
- Create: `backend/tests/customer.api.test.ts`

- [ ] **Step 1: Escrever testes de compatibilidade e conflito**

Cobrir payload plano legado sem endereço, novo payload exigindo CEP/número, concorrência do mesmo WhatsApp, `PATCH` parcial, `PUT` legado e alteração transacional do número.

- [ ] **Step 2: Confirmar falhas**

Run: `npm --prefix backend test -- customer.api.test.ts`

Expected: FAIL nas novas rotas e respostas.

- [ ] **Step 3: Implementar serviço transacional**

Criar cliente, endereço e `CustomerPhone` em `$transaction`. Na troca de número, reservar o novo, atualizar cliente e remover reserva antiga na mesma transação; conflito aborta tudo.

- [ ] **Step 4: Implementar controladores e erros**

Converter validação para `400`, telefone reservado para `409`, ausente para `404` e criação para `201` usando o envelope definido.

- [ ] **Step 5: Preservar endpoints antigos**

Registrar `/phone-availability` antes de `/:id`, implementar `PATCH /:id`, manter `PUT /:id` como alias legado, aceitar payload plano no `POST`/`PUT` e preservar o shape do `GET /api/customers`.

- [ ] **Step 6: Validar checkpoint**

Run: `npm --prefix backend test -- customer.api.test.ts`

Run: `npm --prefix backend exec -- tsc --noEmit`

Expected: PASS.

### Task 5: Implementar consulta de CEP resiliente

**Files:**
- Create: `backend/src/address/cep.provider.ts`
- Create: `backend/src/address/cep.service.ts`
- Create: `backend/src/address/address.controller.ts`
- Modify: `backend/src/app.ts`
- Create: `backend/tests/cep.service.test.ts`
- Create: `backend/tests/cep.api.test.ts`

- [ ] **Step 1: Criar provedor falso nos testes**

Cobrir sucesso, CEP inexistente, timeout e erro do provedor sem registrar endereço em log.

- [ ] **Step 2: Implementar adaptador**

```ts
export interface CepProvider {
  lookup(cep: string, signal: AbortSignal): Promise<CepAddress | null>;
}
```

- [ ] **Step 3: Implementar `ViaCepProvider` concreto**

Usar `fetch('https://viacep.com.br/ws/{cep}/json/')`, mapear somente `logradouro`, `bairro`, `localidade` e `uf`, tratar `erro: true` como não encontrado e nunca registrar payload ou endereço em logs.

- [ ] **Step 4: Implementar timeout e injeção**

Usar `AbortController` por quatro segundos. `AppDependencies` passa a incluir `cepProvider`; `createApp` usa `ViaCepProvider` em produção e falso nos testes. Responder `{ found, address?, manualAllowed: true }` para erros tratáveis.

- [ ] **Step 5: Testar controller e DTO**

Cobrir CEP inválido `400`, sucesso `200`, não encontrado `200`, timeout `200` manual e erro interno inesperado `500`.

- [ ] **Step 6: Validar checkpoint**

Run: `npm --prefix backend test -- cep.service.test.ts`

Run: `npm --prefix backend test -- cep.api.test.ts`

Expected: PASS.

### Task 6: Implementar lote óptico idempotente e registrar rotas

**Files:**
- Create: `backend/src/optical/optical.service.ts`
- Create: `backend/src/optical/optical.controller.ts`
- Modify: `backend/src/customer/customer.routes.ts`
- Modify: `backend/src/app.ts`
- Create: `backend/tests/optical.service.test.ts`
- Create: `backend/tests/optical.api.test.ts`

- [ ] **Step 1: Escrever RED para hash canônico**

Mesmo DTO com ordem de chaves e máscaras diferentes deve produzir o mesmo hash; payload semanticamente diferente deve produzir outro.

- [ ] **Step 2: Implementar normalização, ordenação recursiva e SHA-256**

Run: `npm --prefix backend test -- optical.service.test.ts -t hash`

Expected: PASS.

- [ ] **Step 3: Escrever RED para claim concorrente**

Duas chamadas simultâneas com a mesma chave devem permitir apenas uma transação de domínio.

- [ ] **Step 4: Implementar claim persistente fora da transação de domínio**

Criar `OpticalProfileRequest` como `PROCESSING` com lease de 30 segundos. Em conflito único, carregar request existente: hash diferente retorna conflito; `SUCCEEDED` retorna resultado; `PROCESSING` ativo retorna estado pendente; expirado ou `FAILED` exige `updateMany` condicional para adquirir novo lease.

- [ ] **Step 5: Escrever RED de rollback e sucesso atômico**

Forçar erro na medição e comprovar ausência de perfil, receita, medição e timeline. Request deve continuar existente e ficar `FAILED` após tratamento.

- [ ] **Step 6: Implementar fronteiras transacionais**

A request é reclamada antes. Uma única `$transaction` cria domínio, timeline e atualiza request para `SUCCEEDED` com `resultJson`. Se a transação reverter, um update separado marca `FAILED`. Crash deixa `PROCESSING`; lease expirado permite retomada.

- [ ] **Step 7: Escrever testes HTTP completos**

Cobrir `201` inicial, `200` replay, `202` com `Retry-After`, `409 IDEMPOTENCY_KEY_REUSED`, receita inválida `400`, criação isolada de receita, medição e ocorrência.

- [ ] **Step 8: Registrar endpoints**

Registrar em `customer.routes.ts`: `/:id/optical-profile`, `/:id/prescriptions`, `/:id/measurements` e `/:id/occurrences`; garantir montagem em `app.ts` e ordem posterior às rotas estáticas.

- [ ] **Step 9: Validar checkpoint**

Run: `npm --prefix backend test -- optical.service.test.ts`

Run: `npm --prefix backend test -- optical.api.test.ts`

Expected: PASS sem duplicações ou persistência parcial.

### Task 7: Criar dossiê, timeline e compatibilidade de escritores legados

**Files:**
- Create: `backend/src/timeline/timeline.service.ts`
- Modify: `backend/src/customer/customer.service.ts`
- Modify: `backend/src/customer/customer.controller.ts`
- Modify: `backend/src/controllers/orderController.ts`
- Modify: `backend/src/controllers/calendarController.ts`
- Modify: `backend/src/controllers/prescriptionController.ts`
- Create: `backend/tests/customer.dossier.test.ts`
- Create: `backend/tests/legacy-writers.test.ts`

- [ ] **Step 1: Escrever RED de indicadores**

Testar desempate por ID, idade calculada, receita válida, próximo retorno não cancelado e valores nulos.

- [ ] **Step 2: Implementar serialização completa do dossiê**

A resposta inclui `customer`, `address`, `indicators`, `opticalProfile`, `prescriptions`, `measurements`, `orders`, `appointments`, `occurrences` e `timeline { items, nextCursor }`. Listas completas usam paginação própria quando ultrapassarem 50 itens.

- [ ] **Step 3: Escrever RED de cursor estável**

Cobrir datas iguais, cursor inválido, limite mínimo/máximo e ausência de duplicação entre páginas.

- [ ] **Step 4: Implementar cursor determinístico**

Codificar `{ occurredAt, type, eventId }` em Base64 URL-safe; ordenar conforme especificação e limitar entre 1 e 50.

- [ ] **Step 5: Escrever RED dos escritores legados**

Criar e atualizar pedido/agendamento/receita pelas rotas atuais e comprovar evento append-only. Enviar receita inválida e confirmar `400` sem conversão para zero.

- [ ] **Step 6: Atualizar controladores legados**

Injetar serviço/timeline ou transação compartilhada em `orderController.ts`, `calendarController.ts` e `prescriptionController.ts`. Toda criação e mudança de status grava evento na mesma transação. Remover coerções `Number(value) || 0` da receita e usar os validadores de domínio.

- [ ] **Step 7: Implementar semântica de retorno e adaptação**

Agendamento de retorno permanece `Appointment`; resultado cria `CustomerOccurrence` com `appointmentId`; adaptação histórica é ocorrência; perfil guarda apenas resumo atual.

- [ ] **Step 8: Validar checkpoint**

Run: `npm --prefix backend test -- customer.dossier.test.ts`

Run: `npm --prefix backend test -- legacy-writers.test.ts`

Expected: PASS e histórico sem sobrescrita.

### Task 8: Criar tipos e cliente HTTP do frontend

**Files:**
- Modify: `frontend/src/types/index.ts`
- Create: `frontend/src/services/customerApi.ts`
- Create: `frontend/src/customer/customerForm.types.ts`
- Create: `frontend/src/customer/customerForm.validation.ts`
- Modify: `frontend/package.json`
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/customer/customerForm.validation.test.ts`

- [ ] **Step 1: Instalar testes frontend**

Run: `npm --prefix frontend install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`

- [ ] **Step 2: Configurar Vitest antes do primeiro RED**

Adicionar `"test": "vitest run"` e `"test:watch": "vitest"` em `frontend/package.json`; configurar ambiente `jsdom` e `@testing-library/jest-dom`.

- [ ] **Step 3: Escrever testes de máscaras e etapas**

Cobrir CPF opcional, telefone, CEP, endereço mínimo e perfil óptico pulável.

- [ ] **Step 4: Criar tipos planos e API tipada**

Separar `PersonalDataDraft`, `AddressDraft`, `OpticalProfileDraft`, `CustomerRegistrationDraft` e DTOs de resposta.

- [ ] **Step 5: Implementar `customerApi`**

Centralizar base URL, parse de envelope, abort da consulta de CEP e métodos de cliente/dossiê/lote.

- [ ] **Step 6: Validar checkpoint**

Run: `npm --prefix frontend test -- customerForm.validation.test.ts`

Run: `npm --prefix frontend run build`

Expected: PASS e build concluída.

### Task 9: Construir cadastro guiado responsivo

**Files:**
- Create: `frontend/src/customer/CustomerRegistrationPage.tsx`
- Create: `frontend/src/customer/RegistrationStepper.tsx`
- Create: `frontend/src/customer/PersonalDataStep.tsx`
- Create: `frontend/src/customer/AddressStep.tsx`
- Create: `frontend/src/customer/OpticalProfileStep.tsx`
- Create: `frontend/src/customer/RegistrationReviewStep.tsx`
- Create: `frontend/src/customer/useRegistrationDraft.ts`
- Modify: `frontend/src/App.tsx`
- Create: `frontend/src/customer/useRegistrationDraft.test.ts`
- Create: `frontend/src/customer/CustomerRegistrationPage.test.tsx`
- Create: `frontend/src/customer/CustomerRegistrationAccessibility.test.tsx`

- [ ] **Step 1: Escrever RED do rascunho seguro**

Testar versão, TTL de 30 minutos, exclusão de CPF/dados ópticos/observações, restauração válida, expiração, limpeza ao cancelar e concluir.

- [ ] **Step 2: Implementar `useRegistrationDraft` mínimo**

Usar `sessionStorage`; armazenar `{ version, expiresAt, personalSafe, address }`; nunca serializar campos sensíveis. Expor `restore`, `saveSafe`, `clear` e estado `hasUnsavedChanges`.

- [ ] **Step 3: Escrever RED da etapa pessoal**

Cobrir nome/WhatsApp obrigatórios, CPF inválido quando preenchido, loading da disponibilidade, bloqueio de envio duplicado e link para cliente existente.

- [ ] **Step 4: Implementar shell, stepper e dados pessoais**

Criar rota `/crm/new`; desktop com stepper horizontal e resumo; mobile com etapa atual e rodapé seguro. Cada campo terá `label`, `aria-describedby` e erro local.

- [ ] **Step 5: Escrever RED do endereço**

Cobrir consulta somente com oito dígitos, cancelamento da requisição anterior, resposta obsoleta ignorada, autopreenchimento editável e fallback manual.

- [ ] **Step 6: Implementar `AddressStep`**

Usar `AbortController` por consulta; manter CEP e número obrigatórios; sempre permitir edição manual.

- [ ] **Step 7: Escrever RED do perfil e revisão**

Cobrir pular etapa, limites ópticos, edição pela revisão, criação em duas fases e retentativa sem recriar cliente.

- [ ] **Step 8: Implementar perfil, revisão e submissão**

Gerar chave idempotente uma vez por lote; preservar `customerId` após criação; tratar `202` com retry controlado e `409` de chave divergente como erro não repetível.

- [ ] **Step 9: Escrever RED de acessibilidade e saída**

Confirmar foco automático no resumo de erros, associação erro/campo, foco visível no stepper, confirmação ao sair com alterações, loading anunciado e botão desabilitado durante envio.

- [ ] **Step 10: Implementar comportamento acessível**

Usar `role="alert"`, `aria-live`, foco programático somente após falha, `beforeunload` enquanto houver alterações e confirmação interna ao cancelar.

- [ ] **Step 11: Validar checkpoint**

Run: `npm --prefix frontend test -- useRegistrationDraft.test.ts`

Run: `npm --prefix frontend test -- CustomerRegistrationPage.test.tsx`

Run: `npm --prefix frontend test -- CustomerRegistrationAccessibility.test.tsx`

Run: `npm --prefix frontend run build`

Expected: PASS e build concluída.

### Task 10: Construir dossiê e linha do tempo

**Files:**
- Create: `frontend/src/customer/CustomerDossier.tsx`
- Create: `frontend/src/customer/CustomerTimeline.tsx`
- Create: `frontend/src/customer/CustomerDossier.test.tsx`
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Escrever testes de estados**

Cobrir loading, vazio, erro, indicadores nulos, timeline paginada e ações rápidas.

- [ ] **Step 2: Implementar rota `/crm/:customerId`**

Cabeçalho, indicadores, abas e ações seguindo os componentes visuais existentes.

- [ ] **Step 3: Implementar timeline**

Render discriminado por tipo, carregamento incremental por cursor e estados vazios por aba.

- [ ] **Step 4: Validar checkpoint**

Run: `npm --prefix frontend test -- CustomerDossier.test.tsx`

Run: `npm --prefix frontend run build`

Expected: PASS.

### Task 11: Integrar CRM e validar ponta a ponta

**Files:**
- Modify: `frontend/src/pages/CRM.tsx`
- Modify: `frontend/package.json`
- Modify: `backend/package.json`
- Create: `backend/scripts/start-e2e.ts`
- Create: `frontend/playwright.config.ts`
- Create: `frontend/e2e/customer-registration.spec.ts`
- Create: `frontend/e2e/customer-dossier.spec.ts`
- Create: `frontend/e2e/customer-accessibility.spec.ts`

- [ ] **Step 1: Substituir o painel simples**

“Novo cliente” navega para `/crm/new`; clicar em cliente navega para `/crm/:id`; edição acontece no dossiê.

- [ ] **Step 2: Instalar Playwright e Chromium**

Run: `npm --prefix frontend install -D @playwright/test`

Run: `npm --prefix frontend exec -- playwright install chromium`

Expected: runner e Chromium disponíveis.

- [ ] **Step 3: Criar backend E2E isolado**

`start-e2e.ts` cria SQLite temporário, executa `prisma migrate deploy`, faz seed mínimo, inicia `createApp({ prisma })` em 3001 e remove banco/WAL/journal no encerramento. Nunca usa `dev.db`.

Adicionar script: `"dev:e2e": "tsx scripts/start-e2e.ts"`.

- [ ] **Step 4: Configurar dois web servers**

`playwright.config.ts` inicia `npm --prefix backend run dev:e2e` e `npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173`, aguarda `/health` e a página inicial e não reutiliza servidores fora de CI.

- [ ] **Step 5: Escrever E2E de cadastro**

Criar testes separados para mínimo obrigatório, cadastro completo, CEP indisponível/manual, duplicidade de WhatsApp, falha/retry óptico e recuperação/expiração do rascunho.

- [ ] **Step 6: Escrever E2E de dossiê**

Cobrir indicadores, abas, paginação, criação de evento, mudança de status e ordem determinística da timeline.

- [ ] **Step 7: Escrever E2E de acessibilidade e mobile**

Testar teclado, foco no resumo, erros associados, bloqueio de duplo envio e viewports 390×844, 768×1024 e 1440×960 sem overflow horizontal.

- [ ] **Step 8: Rodar suíte backend**

Run: `npm --prefix backend test`

Run: `npm --prefix backend exec -- tsc --noEmit`

Expected: PASS.

- [ ] **Step 9: Rodar suíte frontend**

Run: `npm --prefix frontend test`

Run: `npm --prefix frontend run lint`

Run: `npm --prefix frontend run build`

Run: `npm --prefix frontend exec -- playwright test`

Expected: PASS em todos os níveis.

- [ ] **Step 10: Fazer cutover e smoke final**

Parar o backend, executar o passo `Task 3B`, reiniciar a aplicação e repetir cadastro mínimo, cadastro completo e abertura do dossiê no banco migrado.

- [ ] **Step 11: Registrar remoção futura da compatibilidade**

Remover payload plano e `PUT` somente após o frontend novo estar publicado e todos os consumidores confirmados.

---

## Ordem de execução e checkpoints

1. Tasks 1–3: fundação, testes e migração segura.
2. Tasks 4–7: API completa e compatível.
3. Tasks 8–10: cadastro e dossiê frontend.
4. Task 11: integração, regressão e responsividade.

Não avançar de fase com testes vermelhos. Não aplicar migração no `dev.db` antes do backup e do teste em cópia.
