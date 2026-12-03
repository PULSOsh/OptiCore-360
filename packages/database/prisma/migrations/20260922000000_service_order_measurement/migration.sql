ALTER TABLE "service_orders" ADD COLUMN "measurementId" UUID;

CREATE INDEX "service_orders_measurementId_idx" ON "service_orders"("measurementId");

ALTER TABLE "service_orders"
ADD CONSTRAINT "service_orders_measurementId_fkey"
FOREIGN KEY ("measurementId") REFERENCES "measurements"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
