import path from 'node:path';
import { randomBytes } from 'node:crypto';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';

import { lookupCep } from './address/address.controller';
import { authRouter } from './auth/auth.routes';
import { requireAuthenticated, requireCsrf, requireRole } from './auth/auth.middleware';
import { catalogRouter } from './catalog/catalog.routes';
import { getDashboardData } from './controllers/dashboardController';
import { createInventoryItem, getInventory } from './controllers/inventoryController';
import { createPrescription, getPrescriptions } from './controllers/prescriptionController';
import { customerRouter } from './customer/customer.routes';
import { unifiedHandler } from './repair/repair.controller';
import { repairRouter } from './repair/repair.routes';
import { salesRouter } from './sales/sales.routes';
import { catalogHandler } from './sales/sales.controller';
import { scheduleResourcesRouter, scheduleRouter } from './schedule/schedule.routes';
import { teamRouter } from './team/team.routes';

export function createApp() {
  const app = express();
  const publicDirectory = path.resolve(__dirname, '..', '..', 'public');
  const corsOrigin = process.env.CORS_ORIGIN?.trim();
  if (process.env.NODE_ENV === 'production' && (corsOrigin === undefined || corsOrigin.length === 0)) throw new Error('CORS_ORIGIN is required in production.');
  const cookieSecret = process.env.COOKIE_SECRET?.trim() || (process.env.NODE_ENV === 'production' ? '' : randomBytes(32).toString('hex'));
  if (cookieSecret.length === 0) throw new Error('COOKIE_SECRET is required in production.');

  app.use(cors({ credentials: true, origin: corsOrigin === undefined || corsOrigin.length === 0 ? true : corsOrigin }));
  app.use(express.json());
  app.use(cookieParser(cookieSecret));

  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'PULSO ERP Backend' }));
  app.use('/api/auth', authRouter);

  app.use('/api/customers', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), customerRouter);
  app.get('/api/address/cep/:cep', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), lookupCep);
  app.get('/api/prescriptions', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT'), getPrescriptions);
  app.post('/api/prescriptions', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), createPrescription);
  app.use('/api/appointments', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), scheduleRouter);
  app.use('/api/schedule', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), scheduleResourcesRouter);
  app.use('/api/orders', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), salesRouter);
  app.get('/api/os', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT'), unifiedHandler);
  app.use('/api/repair-orders', requireAuthenticated, requireCsrf, requireRole('ADMIN', 'CONSULTANT'), repairRouter);
  app.get('/api/dashboard', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT', 'MARKETING'), getDashboardData);
  app.get('/api/inventory', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT'), getInventory);
  app.get('/api/sales/catalog', requireAuthenticated, requireRole('ADMIN', 'CONSULTANT'), catalogHandler);
  app.use('/api/catalog', requireAuthenticated, requireCsrf, requireRole('ADMIN'), catalogRouter);
  app.use('/api/team', requireAuthenticated, requireCsrf, requireRole('ADMIN'), teamRouter);
  app.post('/api/inventory', requireAuthenticated, requireCsrf, requireRole('ADMIN'), createInventoryItem);

  app.use(express.static(publicDirectory));
  app.use((request, response, next) => {
    const isApiOrHealthRequest = request.path === '/health' || request.path.startsWith('/api/');
    if (request.method !== 'GET' || isApiOrHealthRequest) { next(); return; }
    response.sendFile(path.join(publicDirectory, 'index.html'));
  });

  return app;
}
