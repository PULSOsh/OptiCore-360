import { Router } from 'express';

import {
  createAppointmentHandler,
  createLocationHandler,
  createProfessionalHandler,
  getAppointmentHandler,
  listAppointmentsHandler,
  listConsultantsHandler,
  listLocationsHandler,
  listProfessionalsHandler,
  scheduleErrorHandler,
  updateAppointmentHandler,
  updateAppointmentStatusHandler,
  updateProfessionalHandler,
  deleteProfessionalHandler,
} from './schedule.controller';

export const scheduleRouter = Router();
export const scheduleResourcesRouter = Router();

scheduleRouter.get('/', listAppointmentsHandler);
scheduleRouter.get('/:id', getAppointmentHandler);
scheduleRouter.post('/', createAppointmentHandler);
scheduleRouter.patch('/:id', updateAppointmentHandler);
scheduleRouter.put('/:id/status', updateAppointmentStatusHandler);
scheduleRouter.use(scheduleErrorHandler);

scheduleResourcesRouter.get('/consultants', listConsultantsHandler);
scheduleResourcesRouter.get('/professionals', listProfessionalsHandler);
scheduleResourcesRouter.post('/professionals', createProfessionalHandler);
scheduleResourcesRouter.patch('/professionals/:id', updateProfessionalHandler);
scheduleResourcesRouter.delete('/professionals/:id', deleteProfessionalHandler);
scheduleResourcesRouter.get('/locations', listLocationsHandler);
scheduleResourcesRouter.post('/locations', createLocationHandler);
scheduleResourcesRouter.use(scheduleErrorHandler);
