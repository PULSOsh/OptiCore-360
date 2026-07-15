import { randomBytes } from 'node:crypto';
import path from 'node:path';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

import { lookupCep } from './address/address.controller';
import { createAuthRouter } from './auth/auth.routes';
import { requireAuthenticated, requireCsrf, requirePasswordChangeCompleted, requirePermission } from './auth/auth.middleware';
import type { LoginThrottleStore } from './auth/auth.throttle';
import { campaignRouter } from './campaign/campaign.routes';
import { catalogRouter } from './catalog/catalog.routes';
import { getDashboardData } from './controllers/dashboardController';
import { createInventoryItem, getInventory, lookupBarcode, requestInventoryReport, checkInventoryReportStatus } from './controllers/inventoryController';
import { createPrescription, getPrescriptions } from './controllers/prescriptionController';
import { customerRouter } from './customer/customer.routes';
import { documentRouter } from './documents/document.routes';
import { unifiedHandler } from './repair/repair.controller';
import { repairRouter } from './repair/repair.routes';
import { catalogHandler } from './sales/sales.controller';
import { salesRouter } from './sales/sales.routes';
import { scheduleResourcesRouter, scheduleRouter } from './schedule/schedule.routes';
import { storeRouter } from './store/store.routes';
import { teamRouter } from './team/team.routes';
import { financeRouter } from './finance/finance.routes';

const operationGuard = [requireAuthenticated, requirePasswordChangeCompleted];

export function createApp(options: { loginThrottleStore?: LoginThrottleStore } = {}) {
  const app = express();
  const publicDirectory = path.resolve(__dirname, '..', '..', 'public');
  const corsOrigin = process.env.CORS_ORIGIN?.trim();
  if (process.env.NODE_ENV === 'production' && (corsOrigin === undefined || corsOrigin.length === 0)) throw new Error('CORS_ORIGIN is required in production.');
  const cookieSecret = process.env.COOKIE_SECRET?.trim() || (process.env.NODE_ENV === 'production' ? '' : randomBytes(32).toString('hex'));
  if (cookieSecret.length === 0) throw new Error('COOKIE_SECRET is required in production.');
  const permittedDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  app.use(helmet(
    process.env.NODE_ENV === 'production' ? undefined : { contentSecurityPolicy: false }
  ));

  app.use(compression());

  app.use(cors({ credentials: true, origin: (origin, callback) => {
    if (origin === undefined || origin === corsOrigin || (corsOrigin === undefined && permittedDevelopmentOrigin.test(origin))) { callback(null, true); return; }
    callback(new Error('Origin is not allowed by CORS.'));
  } }));
  app.use(express.json());
  app.use(cookieParser(cookieSecret));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1500, // Limit each IP to 1500 requests per `window` (here, per 15 minutes)
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    message: { message: 'Muitas requisições. Tente novamente mais tarde.' },
  });

  app.use('/api/', apiLimiter);

  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'PULSO ERP Backend' }));
  app.use('/api/auth', createAuthRouter(options.loginThrottleStore));
  app.use('/api/customers', ...operationGuard, requireCsrf, requirePermission('CUSTOMERS_READ', 'CUSTOMERS_WRITE'), customerRouter);
  app.get('/api/address/cep/:cep', ...operationGuard, requirePermission('CUSTOMERS_WRITE', 'SALES_CREATE'), lookupCep);
  app.get('/api/prescriptions', ...operationGuard, requirePermission('CUSTOMERS_READ', 'SALES_CREATE'), getPrescriptions);
  app.post('/api/prescriptions', ...operationGuard, requireCsrf, requirePermission('CUSTOMERS_WRITE', 'SALES_CREATE'), createPrescription);
  app.use('/api/appointments', ...operationGuard, requireCsrf, requirePermission('SCHEDULE_READ', 'SCHEDULE_WRITE'), scheduleRouter);
  app.use('/api/schedule', ...operationGuard, requireCsrf, requirePermission('SCHEDULE_READ', 'SCHEDULE_WRITE'), scheduleResourcesRouter);
  app.use('/api/orders', ...operationGuard, requireCsrf, requirePermission('SALES_CREATE', 'SALES_FINANCE'), salesRouter);
  app.get('/api/os', ...operationGuard, requirePermission('OS_READ', 'OS_WRITE'), unifiedHandler);
  app.use('/api/repair-orders', ...operationGuard, requireCsrf, requirePermission('OS_READ', 'OS_WRITE'), repairRouter);
  app.get('/api/dashboard', ...operationGuard, requirePermission('DASHBOARD_READ'), getDashboardData);
  app.get('/api/inventory', ...operationGuard, requirePermission('INVENTORY_READ', 'INVENTORY_WRITE'), getInventory);
  app.post('/api/inventory/report', ...operationGuard, requireCsrf, requirePermission('INVENTORY_READ'), requestInventoryReport);
  app.get('/api/inventory/report/:jobId', ...operationGuard, requirePermission('INVENTORY_READ'), checkInventoryReportStatus);
  app.get('/api/inventory/barcode/:barcode', ...operationGuard, requirePermission('INVENTORY_READ', 'SALES_CREATE'), lookupBarcode);
  app.get('/api/sales/catalog', ...operationGuard, requirePermission('SALES_CREATE'), catalogHandler);
  app.use('/api/catalog', ...operationGuard, requireCsrf, requirePermission('SETTINGS_WRITE'), catalogRouter);
  app.use('/api/team', ...operationGuard, requireCsrf, requirePermission('TEAM_WRITE', 'TEAM_READ'), teamRouter);
  app.use('/api/campaigns', ...operationGuard, requireCsrf, requirePermission('SETTINGS_WRITE'), campaignRouter);
  app.use('/api/documents', ...operationGuard, requireCsrf, requirePermission('SALES_CREATE', 'OS_READ'), documentRouter);
  app.use('/api/store', ...operationGuard, requireCsrf, storeRouter);
  app.use('/api/finance', ...operationGuard, requireCsrf, requirePermission('SALES_FINANCE', 'SETTINGS_WRITE'), financeRouter);
  app.post('/api/inventory', ...operationGuard, requireCsrf, requirePermission('INVENTORY_WRITE'), createInventoryItem);
  app.use(express.static(publicDirectory));
  app.use((request, response, next) => { if (request.method !== 'GET' || request.path === '/health' || request.path.startsWith('/api/')) { next(); return; } response.sendFile(path.join(publicDirectory, 'index.html')); });
  return app;
}
