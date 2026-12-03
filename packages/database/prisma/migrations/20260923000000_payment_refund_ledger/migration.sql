CREATE TYPE "RefundKind" AS ENUM ('ESTORNO', 'DEVOLUCAO');

ALTER TABLE "sale_payments"
  ADD COLUMN "reconciledAt" TIMESTAMP(3),
  ADD COLUMN "reconciliationReference" TEXT,
  ADD COLUMN "reconciledByUserId" UUID;

CREATE TABLE "payment_refunds" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "paymentId" UUID NOT NULL,
  "idempotencyKey" UUID NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "kind" "RefundKind" NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "reason" TEXT NOT NULL,
  "reference" TEXT,
  "createdByUserId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reconciledAt" TIMESTAMP(3),
  "reconciliationReference" TEXT,
  "reconciledByUserId" UUID,
  "voidedAt" TIMESTAMP(3),
  "voidReason" TEXT,
  "voidedByUserId" UUID,

  CONSTRAINT "payment_refunds_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refunds_amount_positive" CHECK ("amount" > 0),
  CONSTRAINT "payment_refunds_method_not_credit" CHECK ("method" <> 'CREDIARIO'),
  CONSTRAINT "payment_refunds_void_or_reconciled" CHECK ("voidedAt" IS NULL OR "reconciledAt" IS NULL)
);

CREATE UNIQUE INDEX "payment_refunds_tenantId_idempotencyKey_key"
  ON "payment_refunds"("tenantId", "idempotencyKey");
CREATE INDEX "payment_refunds_tenantId_unitId_createdAt_idx"
  ON "payment_refunds"("tenantId", "unitId", "createdAt");
CREATE INDEX "payment_refunds_tenantId_paymentId_idx"
  ON "payment_refunds"("tenantId", "paymentId");

ALTER TABLE "payment_refunds"
  ADD CONSTRAINT "payment_refunds_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_refunds"
  ADD CONSTRAINT "payment_refunds_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_refunds"
  ADD CONSTRAINT "payment_refunds_paymentId_fkey"
  FOREIGN KEY ("paymentId") REFERENCES "sale_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
