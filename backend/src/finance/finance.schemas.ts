import { z } from 'zod';

export const createBankAccountSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(['CASH', 'BANK', 'CREDIT_CARD']),
  balanceCents: z.number().int().optional().default(0)
});

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(['INCOME', 'EXPENSE']),
  parentId: z.string().uuid().optional().nullable()
});

export const getTransactionsQuerySchema = z.object({
  status: z.string().optional(),
  type: z.string().optional()
});

export const createTransactionSchema = z.object({
  accountId: z.string().uuid('accountId is required'),
  categoryId: z.string().uuid().optional().nullable(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
  amountCents: z.number().int().positive('Invalid amountCents'),
  status: z.enum(['PENDING', 'PAID', 'OVERDUE', 'CANCELLED']).optional().default('PENDING'),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/)).or(z.string()),
  description: z.string().min(1, 'description is required'),
  supplierName: z.string().optional().nullable(),
  documentNumber: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  notes: z.string().optional().nullable()
});

export const payTransactionParamsSchema = z.object({
  id: z.string().uuid('Invalid transaction ID')
});
