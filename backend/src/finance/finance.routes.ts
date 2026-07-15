import { Router } from 'express';
import { financeHandler } from './finance.controller';
import { validateRequest } from '../utils/validate';
import { 
  createBankAccountSchema, 
  createCategorySchema, 
  createTransactionSchema, 
  getTransactionsQuerySchema, 
  payTransactionParamsSchema 
} from './finance.schemas';

export const financeRouter = Router();

// Bank Accounts
financeRouter.get('/accounts', financeHandler.getBankAccounts);
financeRouter.post('/accounts', validateRequest(createBankAccountSchema), financeHandler.createBankAccount);

// Financial Categories
financeRouter.get('/categories', financeHandler.getCategories);
financeRouter.post('/categories', validateRequest(createCategorySchema), financeHandler.createCategory);

// Financial Transactions
financeRouter.get('/transactions', validateRequest(getTransactionsQuerySchema, 'query'), financeHandler.getTransactions);
financeRouter.post('/transactions', validateRequest(createTransactionSchema), financeHandler.createTransaction);
financeRouter.post('/transactions/:id/pay', validateRequest(payTransactionParamsSchema, 'params'), financeHandler.payTransaction);
