# Agenda Inteligente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Criar uma agenda unificada para compromissos internos e externos com conflitos, etapas e integração ao cliente.

**Architecture:** O domínio de agenda será isolado em backend/src/schedule e manterá compatibilidade com /api/appointments. O frontend separará contratos, serviço HTTP, formulário e central visual, preservando a rota /calendar.

**Tech Stack:** React 19, TypeScript 6, Tailwind CSS, Express 5, Prisma 6 e SQLite.

---

### Task 1: Evoluir domínio da agenda

**Files:**
- Modify: backend/prisma/schema.prisma
- Create: backend/src/schedule/schedule.types.ts
- Create: backend/src/schedule/schedule.validation.ts

- [ ] Adicionar profissionais, locais e campos compatíveis em Appointment.
- [ ] Definir constantes de origem, tipo e situação.
- [ ] Validar datas, duração, profissional e transições.
- [ ] Aplicar schema sem apagar registros existentes.

### Task 2: Criar API transacional

**Files:**
- Create: backend/src/schedule/schedule.service.ts
- Create: backend/src/schedule/schedule.controller.ts
- Create: backend/src/schedule/schedule.routes.ts
- Modify: backend/src/app.ts

- [ ] Listar compromissos com filtros.
- [ ] Criar e reagendar com bloqueio de conflito interno.
- [ ] Permitir sobreposição externa.
- [ ] Atualizar situações e resultado.
- [ ] Registrar timeline do cliente.
- [ ] Expor profissionais e locais.

### Task 3: Criar contratos frontend

**Files:**
- Modify: frontend/src/types/index.ts
- Create: frontend/src/services/scheduleApi.ts
- Create: frontend/src/calendar/schedule.constants.ts

- [ ] Tipar compromissos, profissionais e locais.
- [ ] Criar cliente HTTP com erros estruturados.
- [ ] Centralizar rótulos e cores em português.

### Task 4: Construir central e formulário

**Files:**
- Create: frontend/src/calendar/AppointmentForm.tsx
- Modify: frontend/src/pages/Calendar.tsx

- [ ] Implementar visões dia, semana e mês.
- [ ] Adicionar navegação, busca e filtros.
- [ ] Criar painel diário e ações de situação.
- [ ] Criar formulário interno/externo em etapas.
- [ ] Integrar avisos flutuantes.
- [ ] Garantir layout mobile sem overflow.

### Task 5: Validar

- [ ] Validar schema e TypeScript backend.
- [ ] Executar build frontend.
- [ ] Testar conflito interno e sobreposição externa.
- [ ] Testar etapas do fluxo externo.
- [ ] Verificar 390, 768 e 1440 px.
