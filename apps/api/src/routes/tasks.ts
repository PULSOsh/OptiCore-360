import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, TaskStatus } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';

const createTaskSchema = z.object({
  unitId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  assignedToUserId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  assignedToUserId: z.string().uuid().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
});

export async function taskRoutes(app: FastifyInstance): Promise<void> {
  app.get('/tasks', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const unitIds = user.memberships.filter((m) => hasPermission(user, m.unitId, 'task.view')).map((m) => m.unitId);
    if (unitIds.length === 0) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const tasks = await prisma.task.findMany({
      where: { tenantId: user.tenantId, unitId: { in: unitIds }, status: { not: TaskStatus.CANCELADA } },
      include: {
        assignedTo: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });

    return reply.send({ tasks });
  });

  app.post('/tasks', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = createTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const { unitId } = parsed.data;
    if (!hasPermission(user, unitId, 'task.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { title, description, dueDate, assignedToUserId, customerId } = parsed.data;
    const task = await prisma.task.create({
      data: {
        tenantId: user.tenantId,
        unitId,
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        assignedToUserId,
        customerId,
        createdByUserId: user.id,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'task.created',
      entity: 'Task',
      entityId: task.id,
    });

    return reply.code(201).send({ task });
  });

  app.patch('/tasks/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const task = await prisma.task.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!task) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, task.unitId, 'task.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const { title, description, dueDate, assignedToUserId, status } = parsed.data;
    const updated = await prisma.task.update({
      where: { id },
      data: {
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        assignedToUserId,
        status,
      },
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: task.unitId,
      action: 'task.updated',
      entity: 'Task',
      entityId: id,
      metadata: { from: task.status, to: updated.status },
    });

    return reply.send({ task: updated });
  });
}
