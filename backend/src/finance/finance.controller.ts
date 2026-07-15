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

    const account = await prisma.bankAccount.create({
      data: {
        storeId,
        name,
        type,
        balanceCents,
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

    const category = await prisma.financialCategory.create({
      data: {
        storeId,
        name,
        type,
        parentId: parentId || null,
      }
    });
    res.status(201).json(category);
  },

  // --- Financial Transactions ---
  async getTransactions(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const { status, type } = req.query as { status?: string, type?: string };
    const page = parseInt(typeof req.query.page === 'string' ? req.query.page : '1', 10);
    const limit = parseInt(typeof req.query.limit === 'string' ? req.query.limit : '20', 10);
    
    const skip = (page - 1) * limit;
    const take = limit;

    const where = { 
      storeId,
      ...(status ? { status: status as string } : {}),
      ...(type ? { type: type as string } : {})
    };

    const [total, transactions] = await Promise.all([
      prisma.financialTransaction.count({ where }),
      prisma.financialTransaction.findMany({
        where,
        skip,
        take,
        include: {
          account: true,
          category: true,
        },
        orderBy: { dueDate: 'asc' }
      })
    ]);

    res.json({
      data: transactions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  },

  async createTransaction(req: Request, res: Response) {
    const auth = (req as any).auth;
    const storeId = auth?.storeId;
    if (!storeId) return res.status(403).json({ error: 'Store not found in token' });

    const {
      accountId, categoryId, type, amountCents, status, dueDate, 
      description, supplierName, documentNumber, barcode, notes
    } = req.body;
    
    let paidAt: Date | null = null;
    if (status === 'PAID') {
      paidAt = new Date();
    }

    const transaction = await prisma.financialTransaction.create({
      data: {
        storeId,
        accountId,
        categoryId: categoryId || null,
        type,
        amountCents,
        status,
        dueDate: new Date(dueDate),
        description,
        supplierName: supplierName || null,
        documentNumber: documentNumber || null,
        barcode: barcode || null,
        notes: notes || null,
        paidAt,
        actorId: auth.id
      }
    });

    if (status === 'PAID') {
      await updateAccountBalance(accountId, amountCents, type);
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
