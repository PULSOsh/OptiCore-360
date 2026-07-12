import { Router } from 'express';

import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  getCustomers,
  phoneAvailability,
  updateCustomer,
} from './customer.controller';
import { createMeasurement, createOccurrence, saveOpticalProfile } from '../optical/optical.controller';

export const customerRouter = Router();

customerRouter.get('/', getCustomers);
customerRouter.get('/phone-availability', phoneAvailability);
customerRouter.post('/', createCustomer);
customerRouter.get('/:id', getCustomer);
customerRouter.patch('/:id', updateCustomer);
customerRouter.put('/:id', updateCustomer);
customerRouter.delete('/:id', deleteCustomer);
customerRouter.post('/:id/optical-profile', saveOpticalProfile);
customerRouter.post('/:id/measurements', createMeasurement);
customerRouter.post('/:id/occurrences', createOccurrence);

