import cors from 'cors';
import express from 'express';
import path from 'node:path';

import { lookupCep } from './address/address.controller';
import { scheduleResourcesRouter, scheduleRouter } from './schedule/schedule.routes';
import { customerRouter } from './customer/customer.routes';
import { getDashboardData } from './controllers/dashboardController';
import { getInventory, createInventoryItem } from './controllers/inventoryController';
import { catalogHandler } from './sales/sales.controller';
import { salesRouter } from './sales/sales.routes';
import { getPrescriptions, createPrescription } from './controllers/prescriptionController';
import { repairRouter } from './repair/repair.routes';
import { unifiedHandler } from './repair/repair.controller';
import { catalogRouter } from './catalog/catalog.routes';
import { teamRouter } from './team/team.routes';

export function createApp() {
  const app = express();
  const publicDirectory = path.resolve(__dirname, '..', '..', 'public');
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'PULSO ERP Backend' }));
  app.use('/api/customers', customerRouter);
  app.get('/api/address/cep/:cep', lookupCep);

  app.get('/api/prescriptions', getPrescriptions);
  app.post('/api/prescriptions', createPrescription);
  app.use('/api/appointments', scheduleRouter);
  app.use('/api/schedule', scheduleResourcesRouter);
  app.use('/api/orders', salesRouter);
  app.get('/api/os', unifiedHandler);
  app.use('/api/repair-orders', repairRouter);
  app.get('/api/dashboard', getDashboardData);
  app.get('/api/inventory', getInventory);
  app.get('/api/sales/catalog', catalogHandler);
  app.use('/api/catalog', catalogRouter);
  app.use('/api/team', teamRouter);
  app.post('/api/inventory', createInventoryItem);

  app.use(express.static(publicDirectory));
  app.use((request, response, next) => {
    const isApiOrHealthRequest = request.path === '/health' || request.path.startsWith('/api/');

    if (request.method !== 'GET' || isApiOrHealthRequest) {
      next();
      return;
    }

    response.sendFile(path.join(publicDirectory, 'index.html'));
  });

  return app;
}


