import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, LeadStage, LeadSource } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { createNotification } from '../lib/notifications';

const createLeadSchema = z.object({
  unitId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  name: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  source: z.nativeEnum(LeadSource).default(LeadSource.OUTRO),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const updateLeadSchema = z.object({
  stage: z.nativeEnum(LeadStage).optional(),
  name: z.string().min(1).optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
  lostReason: z.string().optional(),
});

const leadFromCustomerSchema = z.object({
  customerId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  source: z.nativeEnum(LeadSource).default(LeadSource.OUTRO),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const importLeadRowSchema = z.object({
  name: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(1).max(40).optional(),
  email: z.string().trim().max(320).email().optional(),
  source: z.nativeEnum(LeadSource).optional(),
  estimatedValue: z.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
}).refine((row) => Boolean(row.phone || row.email), {
  message: 'informe_telefone_ou_email',
  path: ['phone'],
});

const importLeadsSchema = z.object({
  unitId: z.string().uuid(),
  stage: z.nativeEnum(LeadStage).default(LeadStage.NOVO_CONTATO),
  source: z.nativeEnum(LeadSource).default(LeadSource.OUTRO),
  rows: z.array(z.unknown()).min(1).max(1000),
});

type ExistingLeadContact = { phone: string | null; email: string | null };

function normalizeEmail(value?: string | null): string | null {
  const normalized = value?.trim().toLowerCase();
  return normalized || null;
}

function normalizePhone(value?: string | null): string | null {
  const normalized = value?.replace(/\D/g, '');
  return normalized || null;
}

function analyzeLeadRows(
  rows: unknown[],
  defaults: { stage: LeadStage; source: LeadSource },
  existingContacts: ExistingLeadContact[],
) {
  const databaseEmails = new Set(existingContacts.map((lead) => normalizeEmail(lead.email)).filter(Boolean));
  const databasePhones = new Set(existingContacts.map((lead) => normalizePhone(lead.phone)).filter(Boolean));
  const fileEmails = new Set<string>();
  const filePhones = new Set<string>();
  const errors: Array<{ row: number; code: string; details?: unknown }> = [];
  const prepared: Array<{
    name: string;
    phone?: string;
    email?: string;
    source: LeadSource;
    stage: LeadStage;
    estimatedValue?: number;
    notes?: string;
  }> = [];
  let invalid = 0;
  let duplicates = 0;

  rows.forEach((rawRow, index) => {
    const parsed = importLeadRowSchema.safeParse(rawRow);
    if (!parsed.success) {
      invalid += 1;
      errors.push({ row: index + 1, code: 'linha_invalida', details: parsed.error.flatten() });
      return;
    }

    const row = parsed.data;
    const emailKey = normalizeEmail(row.email);
    const phoneKey = normalizePhone(row.phone);
    if (!emailKey && !phoneKey) {
      invalid += 1;
      errors.push({ row: index + 1, code: 'contato_invalido' });
      return;
    }

    const duplicateInFile =
      (emailKey ? fileEmails.has(emailKey) : false) ||
      (phoneKey ? filePhones.has(phoneKey) : false);
    const duplicateInDatabase =
      (emailKey ? databaseEmails.has(emailKey) : false) ||
      (phoneKey ? databasePhones.has(phoneKey) : false);

    if (emailKey) fileEmails.add(emailKey);
    if (phoneKey) filePhones.add(phoneKey);

    if (duplicateInFile || duplicateInDatabase) {
      duplicates += 1;
      errors.push({
        row: index + 1,
        code: duplicateInFile ? 'duplicado_arquivo' : 'duplicado_banco',
      });
      return;
    }

    prepared.push({
      name: row.name,
      phone: row.phone,
      email: row.email,
      source: row.source ?? defaults.source,
      stage: defaults.stage,
      estimatedValue: row.estimatedValue,
      notes: row.notes,
    });
  });

  return { prepared, invalid, duplicates, errors };
}

export async function leadRoutes(app: FastifyInstance): Promise<void> {

  app.post('/leads/import/preview', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = importLeadsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, stage, source, rows } = parsed.data;
    if (!hasPermission(user, unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existingContacts = await prisma.lead.findMany({
      where: { tenantId: user.tenantId, unitId },
      select: { phone: true, email: true },
    });
    const analysis = analyzeLeadRows(rows, { stage, source }, existingContacts);

    return reply.send({
      total: rows.length,
      valid: analysis.prepared.length,
      invalid: analysis.invalid,
      duplicates: analysis.duplicates,
      errors: analysis.errors,
      rows: rows.map((_, index) => {
        const rowError = analysis.errors.find((error) => error.row === index + 1);
        return {
          rowNumber: index + 1,
          valid: !rowError,
          status: !rowError ? 'valid' : rowError.code.startsWith('duplicado_') ? 'duplicate' : 'invalid',
          errors: rowError ? [rowError.code] : [],
        };
      }),
    });
  });

  app.post('/leads/import', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = importLeadsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { unitId, stage, source, rows } = parsed.data;
    if (!hasPermission(user, unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const batchId = randomUUID();
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${user.tenantId}:${unitId}`}))`;
      const existingContacts = await tx.lead.findMany({
        where: { tenantId: user.tenantId, unitId },
        select: { phone: true, email: true },
      });
      const analysis = analyzeLeadRows(rows, { stage, source }, existingContacts);
      const created = analysis.prepared.length
        ? await tx.lead.createMany({
            data: analysis.prepared.map((row) => ({
              ...row,
              tenantId: user.tenantId,
              unitId,
            })),
          })
        : { count: 0 };

      await tx.auditLog.create({
        data: {
          tenantId: user.tenantId,
          userId: user.id,
          unitId,
          action: 'lead.imported',
          entity: 'LeadImport',
          metadata: {
            batchId,
            total: rows.length,
            created: created.count,
            invalid: analysis.invalid,
            duplicates: analysis.duplicates,
          },
        },
      });

      return { analysis, created: created.count };
    }, { isolationLevel: 'Serializable' });

    return reply.code(201).send({
      batchId,
      total: rows.length,
      created: result.created,
      skipped: rows.length - result.created,
      invalid: result.analysis.invalid,
      duplicates: result.analysis.duplicates,
      errors: result.analysis.errors,
    });
  });

  app.get('/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const allowedUnitIds = user.memberships
      .filter((m) => hasPermission(user, m.unit.id, 'lead.view'))
      .map((m) => m.unit.id);

    if (allowedUnitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const leads = await prisma.lead.findMany({
      where: { tenantId: user.tenantId, unitId: { in: allowedUnitIds } },
      include: { customer: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ leads });
  });

  app.get('/customers/:customerId/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { customerId } = request.params as { customerId: string };

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'lead.view')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const leads = await prisma.lead.findMany({
      where: { customerId, tenantId: user.tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ leads });
  });

  app.post('/leads', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createLeadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId } = parsed.data;
    if (!hasPermission(user, unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const lead = await prisma.lead.create({
      data: { ...parsed.data, tenantId: user.tenantId },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'lead.created',
      entity: 'Lead',
      entityId: lead.id,
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId,
      type: 'LEAD_CRIADO',
      title: 'Novo lead no funil',
      message: `${lead.name} entrou no funil comercial.`,
      link: '/dashboard/crm',
    });

    return reply.code(201).send({ lead });
  });

  app.patch('/leads/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateLeadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const lead = await prisma.lead.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lead) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, lead.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.lead.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: lead.unitId,
      action: 'lead.updated',
      entity: 'Lead',
      entityId: id,
      metadata: { from: lead.stage, to: updated.stage },
    });

    return reply.send({ lead: updated });
  });

  app.post('/leads/:id/convert', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const lead = await prisma.lead.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!lead) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, lead.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      let customerId = lead.customerId;
      if (!customerId) {
        const customer = await tx.customer.create({
          data: {
            tenantId: user.tenantId,
            unitId: lead.unitId,
            name: lead.name,
            phone: lead.phone,
            email: lead.email,
          },
        });
        customerId = customer.id;
      }

      return tx.lead.update({ where: { id }, data: { stage: LeadStage.GANHO, customerId } });
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: lead.unitId,
      action: 'lead.converted',
      entity: 'Lead',
      entityId: id,
      metadata: { customerId: updated.customerId, customerCreated: !lead.customerId },
    });

    return reply.send({ lead: updated });
  });

  app.post('/leads/from-customer', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = leadFromCustomerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { customerId, campaignId, source, estimatedValue, notes } = parsed.data;

    const customer = await prisma.customer.findFirst({ where: { id: customerId, tenantId: user.tenantId } });
    if (!customer) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, customer.unitId, 'lead.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const existing = await prisma.lead.findFirst({
      where: {
        tenantId: user.tenantId,
        customerId,
        stage: { notIn: [LeadStage.GANHO, LeadStage.PERDIDO] },
      },
    });
    if (existing) {
      return reply.code(409).send({ error: 'lead_ja_existe', leadId: existing.id });
    }

    const lead = await prisma.lead.create({
      data: {
        tenantId: user.tenantId,
        unitId: customer.unitId,
        customerId,
        campaignId,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        source,
        stage: LeadStage.QUALIFICADO,
        estimatedValue,
        notes,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: customer.unitId,
      action: 'lead.created_from_customer',
      entity: 'Lead',
      entityId: lead.id,
      metadata: { customerId },
    });

    await createNotification({
      tenantId: user.tenantId,
      unitId: customer.unitId,
      type: 'LEAD_CRIADO',
      title: 'Novo lead no funil',
      message: `${lead.name} entrou no funil comercial.`,
      link: '/dashboard/crm',
    });

    return reply.code(201).send({ lead });
  });
}
