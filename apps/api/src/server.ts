import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { env } from './env';
import { authRoutes } from './routes/auth';
import { unitRoutes } from './routes/units';
import { auditRoutes } from './routes/audit';
import { customerRoutes } from './routes/customers';
import { prescriptionRoutes } from './routes/prescriptions';
import { measurementRoutes } from './routes/measurements';
import { frameRoutes } from './routes/frames';
import { lensRoutes } from './routes/lenses';
import { compatibilityRoutes } from './routes/compatibility';
import { budgetRoutes } from './routes/budgets';
import { saleRoutes } from './routes/sales';
import { leadRoutes } from './routes/leads';
import { stockRoutes } from './routes/stock';
import { serviceOrderRoutes } from './routes/service-orders';
import { purchaseRoutes } from './routes/purchases';
import { financeRoutes } from './routes/finance';
import { paymentReconciliationRoutes } from './routes/payment-reconciliation';
import { biRoutes } from './routes/bi';
import { goalRoutes } from './routes/goals';
import { commissionRoutes } from './routes/commissions';
import { loyaltyRoutes } from './routes/loyalty';
import { warrantyRoutes } from './routes/warranties';
import { tenantRoutes } from './routes/tenant';
import { adminRoutes } from './routes/admin';
import { frameTransferRoutes } from './routes/frame-transfers';
import { notificationRoutes } from './routes/notifications';
import { campaignRoutes } from './routes/campaigns';
import { couponRoutes } from './routes/coupons';
import { cashRoutes } from './routes/cash';
import { taskRoutes } from './routes/tasks';
import { creditRoutes } from './routes/credit';
import { deviceRoutes } from './routes/devices';
import { devicePdvRoutes } from './routes/device-pdv';
import { labelRoutes } from './routes/labels';
import { inventoryRoutes } from './routes/inventory';
import { userRoutes } from './routes/users';
import { operationsRoutes } from './routes/operations';

async function main() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: env.corsOrigin, credentials: true });
  await app.register(cookie, { secret: env.cookieSecret });
  await app.register(rateLimit, { global: true, max: 100, timeWindow: '1 minute' });

  app.get('/health', async () => ({ status: 'ok', service: 'opticore-api' }));
  app.get('/api/health', async () => ({ status: 'ok', service: 'opticore-api' }));

  await app.register(authRoutes);
  await app.register(unitRoutes);
  await app.register(auditRoutes);
  await app.register(customerRoutes);
  await app.register(prescriptionRoutes);
  await app.register(measurementRoutes);
  await app.register(frameRoutes);
  await app.register(lensRoutes);
  await app.register(compatibilityRoutes);
  await app.register(budgetRoutes);
  await app.register(saleRoutes);
  await app.register(leadRoutes);
  await app.register(stockRoutes);
  await app.register(serviceOrderRoutes);
  await app.register(purchaseRoutes);
  await app.register(financeRoutes);
  await app.register(paymentReconciliationRoutes);
  await app.register(biRoutes);
  await app.register(goalRoutes);
  await app.register(commissionRoutes);
  await app.register(loyaltyRoutes);
  await app.register(warrantyRoutes);
  await app.register(tenantRoutes);
  await app.register(adminRoutes);
  await app.register(frameTransferRoutes);
  await app.register(notificationRoutes);
  await app.register(campaignRoutes);
  await app.register(couponRoutes);
  await app.register(cashRoutes);
  await app.register(taskRoutes);
  await app.register(creditRoutes);
  await app.register(deviceRoutes);
  await app.register(devicePdvRoutes);
  await app.register(labelRoutes);
  await app.register(inventoryRoutes);
  await app.register(userRoutes);
  await app.register(operationsRoutes);

  await app.listen({ port: env.port, host: '0.0.0.0' });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
