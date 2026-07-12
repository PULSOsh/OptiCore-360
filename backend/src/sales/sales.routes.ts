import { Router } from 'express';

import {
  cancelSaleHandler,
  confirmQuoteHandler,
  createSaleHandler,
  deleteSaleHandler,
  getSaleHandler,
  listSalesHandler,
  salesErrorHandler,
  updateQuoteHandler,
  updateSaleStatusHandler,
} from './sales.controller';

export const salesRouter = Router();

salesRouter.get('/', listSalesHandler);
salesRouter.get('/:id', getSaleHandler);
salesRouter.post('/', createSaleHandler);
salesRouter.put('/:id', updateQuoteHandler);
salesRouter.delete('/:id', deleteSaleHandler);
salesRouter.put('/:id/status', updateSaleStatusHandler);
salesRouter.post('/:id/confirm', confirmQuoteHandler);
salesRouter.post('/:id/cancel', cancelSaleHandler);
salesRouter.use(salesErrorHandler);
