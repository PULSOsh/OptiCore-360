# Perfis, Metas e Comissões Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Administrar usuários, perfis, permissões, metas mensais e comissão fotografada por venda.

**Architecture:** Prisma guarda perfis, permissões e metas; middleware de desenvolvimento resolve o usuário atual; vendas referenciam vendedor e taxa fotografada; React cria administração e painel individual.

**Tech Stack:** React, TypeScript, Express, Prisma, SQLite.

---

### Task 1: Modelos de acesso e metas

- [ ] Criar `AccessProfile`, `ProfilePermission` e `SalesGoal`; relacionar perfil e comissão a `SystemUser`.
- [ ] Adicionar `sellerId` e `commissionRateBasisPoints` a `Order`, com migração/backfill de nomes legados.
- [ ] Seed dos perfis Administrador, Vendedor e Marketing com a matriz aprovada.
- [ ] Testar unicidade de meta mensal e proteção do último administrador.

### Task 2: Autorização e API

- [ ] Criar middleware `x-dev-user-id`, resolução do administrador padrão e `requirePermission`.
- [ ] Criar CRUD de usuários, perfis e metas; bloquear ações sem permissão.
- [ ] Criar endpoint de desempenho próprio/equipe por mês, incluindo vendas elegíveis, meta e comissão.
- [ ] Fazer a venda fotografar vendedor e taxa no momento de criar/confirmar.
- [ ] Testar 401/403, comissão histórica, metas geral/individual e vendas canceladas.

### Task 3: Administração de equipe

- [ ] Criar página `Equipe e acesso` com abas Usuários, Perfis e Metas.
- [ ] Criar formulário em página própria para usuário/perfil, no padrão do cadastro de cliente.
- [ ] Exibir matriz de permissões por módulo/ação e comissão percentual.
- [ ] Criar formulário mensal de metas geral e individual.

### Task 4: Painel do vendedor

- [ ] Criar cartão/página de desempenho com meta, progresso, faltante, vendas e comissão estimada.
- [ ] Restringir dados a si próprio para Vendedor e ocultar financeiro para Marketing.
- [ ] Atualizar Dashboard para consumir dados reais, não mocks.
- [ ] Rodar `npm exec tsc -- --noEmit` no backend e `npm run build` no frontend.