-- Classificação operacional: óculos, lentes e solar são vendas; demais descrições são consertos.
-- A aplicação também aplica a mesma regra em novos cadastros.
WITH classified AS (
  SELECT
    s.id,
    CASE WHEN EXISTS (
      SELECT 1
      FROM sale_items si
      WHERE si."saleId" = s.id
        AND (
          lower(translate(si.description, 'áàãâäéèêëíìîïóòõôöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')) LIKE '%ocul%'
          OR lower(translate(si.description, 'áàãâäéèêëíìîïóòõôöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')) LIKE '%lent%'
          OR lower(translate(si.description, 'áàãâäéèêëíìîïóòõôöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')) LIKE '%solar%'
        )
    ) THEN 'VENDA'::"SaleType" ELSE 'CONSERTO'::"SaleType" END AS expected_type
  FROM sales s
)
UPDATE sales AS s
SET type = classified.expected_type
FROM classified
WHERE classified.id = s.id
  AND s.type IS DISTINCT FROM classified.expected_type;

-- Mantém ordens de serviço antigas coerentes com a classificação resultante.
UPDATE service_orders AS so
SET
  workflow = 'CONSERTO'::"ServiceOrderWorkflow",
  status = CASE
    WHEN so.status = 'AGUARDANDO_LABORATORIO'::"ServiceOrderStatus" THEN 'CONSERTANDO'::"ServiceOrderStatus"
    ELSE so.status
  END
FROM sales s
WHERE s.id = so."saleId"
  AND s.type = 'CONSERTO'::"SaleType"
  AND so.workflow = 'MONTAGEM'::"ServiceOrderWorkflow";
