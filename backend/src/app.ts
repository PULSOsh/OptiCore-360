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
import { requireAuthenticated, requireCsrf, requirePasswordChangeCompleted, requireRole } from './auth/auth.middleware';
import type { LoginThrottleStore } from './auth/auth.throttle';
import { campaignRouter } from './campaign/campaign.routes';
import { catalogRouter } from './catalog/catalog.routes';
import { getDashboardData } from './controllers/dashboardController';
import { createInventoryItem, getInventory, lookupBarcode } from './controllers/inventoryController';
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
  app.use('/api/customers', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), customerRouter);
  app.get('/api/address/cep/:cep', ...operationGuard, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), lookupCep);
  app.get('/api/prescriptions', ...operationGuard, requireRole('ADMIN', 'CONSULTANT'), getPrescriptions);
  app.post('/api/prescriptions', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), createPrescription);
  app.use('/api/appointments', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), scheduleRouter);
  app.use('/api/schedule', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), scheduleResourcesRouter);
  app.use('/api/orders', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), salesRouter);
  app.get('/api/os', ...operationGuard, requireRole('ADMIN', 'CONSULTANT'), unifiedHandler);
  app.use('/api/repair-orders', ...operationGuard, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), repairRouter);
  app.get('/api/dashboard', ...operationGuard, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), getDashboardData);
  app.get('/api/inventory', ...operationGuard, requireRole('ADMIN', 'CONSULTANT'), getInventory);
  app.get('/api/inventory/barcode/:barcode', ...operationGuard, requireRole('ADMIN', 'CONSULTANT'), lookupBarcode);
  app.get('/api/sales/catalog', ...operationGuard, requireRole('ADMIN', 'CONSULTANT'), catalogHandler);
  app.use('/api/catalog', ...operationGuard, requireCsrf, requireRole('ADMIN'), catalogRouter);
  app.use('/api/team', ...operationGuard, requireCsrf, requireRole('ADMIN'), teamRouter);
  app.use('/api/campaigns', ...operationGuard, requireCsrf, requireRole('ADMIN'), campaignRouter);
  app.use('/api/documents', ...operationGuard, requireCsrf, documentRouter);
  app.use('/api/store', ...operationGuard, requireCsrf, storeRouter);
  app.post('/api/inventory', ...operationGuard, requireCsrf, requireRole('ADMIN'), createInventoryItem);
  app.use(express.static(publicDirectory));
  app.use((request, response, next) => { if (request.method !== 'GET' || request.path === '/health' || request.path.startsWith('/api/')) { next(); return; } response.sendFile(path.join(publicDirectory, 'index.html')); });
  return app;
}
