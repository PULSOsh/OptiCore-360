import { Router } from 'express';
import { financeHandler } from './finance.controller';

export const financeRouter = Router();

// Bank Accounts
financeRouter.get('/accounts', financeHandler.getBankAccounts);
financeRouter.post('/accounts', financeHandler.createBankAccount);

// Financial Categories
financeRouter.get('/categories', financeHandler.getCategories);
financeRouter.post('/categories', financeHandler.createCategory);

// Financial Transactions
financeRouter.get('/transactions', financeHandler.getTransactions);
financeRouter.post('/transactions', financeHandler.createTransaction);
financeRouter.post('/transactions/:id/pay', financeHandler.payTransaction);
