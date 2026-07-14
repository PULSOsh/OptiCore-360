import { Request, Response } from 'express';
import { prisma } from '../prisma';

export const financeHandler = {
  // --- Bank Accounts ---
  async getBankAccounts(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const accounts = await prisma.bankAccount.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(accounts);
  },

  async createBankAccount(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const { name, type, balanceCents } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (!['CASH', 'BANK', 'CREDIT_CARD'].includes(type)) return res.status(400).json({ error: 'Invalid type' });

    const account = await prisma.bankAccount.create({
      data: {
        storeId,
        name: String(name),
        type: String(type),
        balanceCents: typeof balanceCents === 'number' ? balanceCents : 0,
      }
    });
    res.status(201).json(account);
  },

  // --- Financial Categories ---
  async getCategories(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const categories = await prisma.financialCategory.findMany({
      where: { storeId },
      orderBy: { name: 'asc' }
    });
    res.json(categories);
  },

  async createCategory(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const { name, type, parentId } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (!['INCOME', 'EXPENSE'].includes(type)) return res.status(400).json({ error: 'Invalid type' });

    const category = await prisma.financialCategory.create({
      data: {
        storeId,
        name: String(name),
        type: String(type),
        parentId: typeof parentId === 'string' ? parentId : null,
      }
    });
    res.status(201).json(category);
  },

  // --- Financial Transactions ---
  async getTransactions(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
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
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const {
      accountId, categoryId, type, amountCents, status, dueDate, 
      description, supplierName, documentNumber, barcode, notes
    } = req.body;

    if (!accountId) return res.status(400).json({ error: 'accountId is required' });
    if (!['INCOME', 'EXPENSE', 'TRANSFER'].includes(type)) return res.status(400).json({ error: 'Invalid type' });
    if (typeof amountCents !== 'number' || amountCents <= 0) return res.status(400).json({ error: 'Invalid amountCents' });
    if (!dueDate) return res.status(400).json({ error: 'dueDate is required' });
    if (!description) return res.status(400).json({ error: 'description is required' });

    const parsedStatus = ['PENDING', 'PAID', 'OVERDUE', 'CANCELLED'].includes(status) ? status : 'PENDING';
    
    let paidAt: Date | null = null;
    if (parsedStatus === 'PAID') {
      paidAt = new Date();
    }

    const transaction = await prisma.financialTransaction.create({
      data: {
        storeId,
        accountId: String(accountId),
        categoryId: typeof categoryId === 'string' ? categoryId : null,
        type: String(type),
        amountCents: amountCents,
        status: parsedStatus,
        dueDate: new Date(String(dueDate)),
        description: String(description),
        supplierName: typeof supplierName === 'string' ? supplierName : null,
        documentNumber: typeof documentNumber === 'string' ? documentNumber : null,
        barcode: typeof barcode === 'string' ? barcode : null,
        notes: typeof notes === 'string' ? notes : null,
        paidAt,
        actorId: auth.id
      }
    });

    if (parsedStatus === 'PAID') {
      await updateAccountBalance(String(accountId), amountCents, String(type));
    }

    res.status(201).json(transaction);
  },

  async payTransaction(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const id = req.params.id as string;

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
        actorId: auth.id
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
