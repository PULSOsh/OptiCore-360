-- Preserve the original registration timestamp while adding an editable sale/competence date.
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "saleDate" TIMESTAMP(3);

UPDATE "sales"
SET "saleDate" = "createdAt"
WHERE "saleDate" IS NULL;

ALTER TABLE "sales"
  ALTER COLUMN "saleDate" SET DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN "saleDate" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "sales_tenantId_unitId_saleDate_idx" ON "sales"("tenantId", "unitId", "saleDate");
