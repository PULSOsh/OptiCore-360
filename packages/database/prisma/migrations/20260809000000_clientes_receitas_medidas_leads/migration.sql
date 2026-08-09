-- AlterTable
ALTER TABLE "prescriptions"
  ADD COLUMN "archivedAt" TIMESTAMP(3),
  ADD COLUMN "supersedesId" UUID;

-- AlterTable
ALTER TABLE "measurements"
  ADD COLUMN "saleItemId" UUID;

-- CreateIndex
CREATE INDEX "prescriptions_supersedesId_idx" ON "prescriptions"("supersedesId");

-- CreateIndex
CREATE UNIQUE INDEX "measurements_saleItemId_key" ON "measurements"("saleItemId");

-- AddForeignKey
ALTER TABLE "prescriptions"
  ADD CONSTRAINT "prescriptions_supersedesId_fkey"
  FOREIGN KEY ("supersedesId") REFERENCES "prescriptions"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measurements"
  ADD CONSTRAINT "measurements_saleItemId_fkey"
  FOREIGN KEY ("saleItemId") REFERENCES "sale_items"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
