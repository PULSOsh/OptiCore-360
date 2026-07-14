import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { z } from 'zod';

export const financeHandler = {
  // --- Bank Accounts ---
  async getBankAccounts(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const accounts = await prisma.bankAccount.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(accounts);
  },

  async createBankAccount(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const schema = z.object({
      name: z.string().min(1),
      type: z.enum(['CASH', 'BANK', 'CREDIT_CARD']),
      balanceCents: z.number().default(0),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

    const account = await prisma.bankAccount.create({
      data: {
        storeId,
        ...parsed.data
      }
    });
    res.status(201).json(account);
  },

  // --- Financial Categories ---
  async getCategories(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const categories = await prisma.financialCategory.findMany({
      where: { storeId },
      orderBy: { name: 'asc' }
    });
    res.json(categories);
  },

  async createCategory(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const schema = z.object({
      name: z.string().min(1),
      type: z.enum(['INCOME', 'EXPENSE']),
      parentId: z.string().optional().nullable(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

    const category = await prisma.financialCategory.create({
      data: {
        storeId,
        ...parsed.data
      }
    });
    res.status(201).json(category);
  },

  // --- Financial Transactions ---
  async getTransactions(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const { status, type } = req.query;

    const transactions = await prisma.financialTransaction.findMany({
      where: { 
        storeId,
        ...(status ? { status: String(status) } : {}),
        ...(type ? { type: String(type) } : {})
      },
      include: {
        account: true,
        category: true,
      },
      orderBy: { dueDate: 'asc' }
    });
    res.json(transactions);
  },

  async createTransaction(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const schema = z.object({
      accountId: z.string().uuid(),
      categoryId: z.string().uuid().optional().nullable(),
      type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
      amountCents: z.number().int().positive(),
      status: z.enum(['PENDING', 'PAID', 'OVERDUE', 'CANCELLED']).default('PENDING'),
      dueDate: z.string().transform(str => new Date(str)),
      description: z.string().min(1),
      supplierName: z.string().optional(),
      documentNumber: z.string().optional(),
      barcode: z.string().optional(),
      notes: z.string().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });

    const data = parsed.data;

    let paidAt = undefined;
    if (data.status === 'PAID') {
      paidAt = new Date();
    }

    const transaction = await prisma.financialTransaction.create({
      data: {
        storeId,
        ...data,
        paidAt,
        actorId: req.user.id
      }
    });

    if (data.status === 'PAID') {
      await updateAccountBalance(data.accountId, data.amountCents, data.type);
    }

    res.status(201).json(transaction);
  },

  async payTransaction(req: Request, res: Response) {
    const storeId = req.user?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const { id } = req.params;

    const tx = await prisma.financialTransaction.findUnique({
      where: { id }
    });

    if (!tx || tx.storeId !== storeId) return res.status(404).json({ error: 'Transaction not found' });
    if (tx.status === 'PAID') return res.status(400).json({ error: 'Transaction already paid' });

    const updated = await prisma.financialTransaction.update({
      where: { id },
      data: {
        status: 'PAID',
        paidAt: new Date(),
        actorId: req.user.id
      }
    });

    await updateAccountBalance(updated.accountId, updated.amountCents, updated.type);

    res.json(updated);
  }
};

async function updateAccountBalance(accountId: string, amountCents: number, type: string) {
  const account = await prisma.bankAccount.findUnique({ where: { id: accountId } });
  if (!account) return;

  let newBalance = account.balanceCents;
  if (type === 'INCOME') newBalance += amountCents;
  else if (type === 'EXPENSE') newBalance -= amountCents;

  await prisma.bankAccount.update({
    where: { id: accountId },
    data: { balanceCents: newBalance }
  });
}
