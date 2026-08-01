# Arquitetura técnica recomendada

## Stack de referência
- Web: Next.js/React + TypeScript.
- Mobile: React Native/Expo.
- API: NestJS ou Fastify modular com TypeScript.
- Banco: PostgreSQL.
- ORM: Prisma ou Drizzle.
- Cache/filas: Redis.
- Arquivos: S3/MinIO.
- Busca: PostgreSQL FTS inicialmente; OpenSearch em escala.
- Observabilidade: OpenTelemetry, logs estruturados, Sentry e métricas.

## Domínios
Identity, Tenant, Units, Customers, ClinicalOptical, Catalog, Inventory, Sales, ServiceOrders, Finance, CRM, Marketing, Files, Reporting, Billing e Audit.

## Multi-tenancy
Banco compartilhado com `tenant_id` em todas as tabelas de negócio, Row Level Security e validação na aplicação. Clientes enterprise podem evoluir para isolamento dedicado.

## Padrões
- API REST documentada e eventos de domínio.
- Outbox para eventos confiáveis.
- Idempotência em pagamentos, importações e integrações.
- Snapshots em venda/OS para preservar histórico.
- Feature flags e limites por plano.
