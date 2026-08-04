# Registro de migrations

**Atenção: este projeto NÃO usa `prisma migrate deploy`.**

O `CMD` do `apps/api/Dockerfile` roda `prisma db push` a cada subida do container,
que sincroniza o banco com o `schema.prisma` sem consultar esta pasta.

Os arquivos aqui são **registro auditável** do SQL que foi efetivamente aplicado em
produção — úteis para revisão e para reconstruir o histórico, mas não são executados
automaticamente por nada.

Se algum dia o projeto migrar para `migrate deploy`, será preciso fazer o baseline do
banco de produção primeiro (`prisma migrate resolve --applied <nome_da_migration>`),
senão o Prisma vai tentar reaplicar mudanças que já existem e falhar.

## Aplicadas

- `20260804000000_conserto_pdv_etiquetas_inventario` — aplicada manualmente em produção
  em 2026-08-04, dentro de transação, após backup. Adiciona `SaleType`/`sales.type`,
  `devices`, `inventory_counts`, `inventory_count_items` e os enums correspondentes.
