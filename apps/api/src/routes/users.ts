import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { randomBytes } from 'crypto';
import { prisma } from '@opticore/database';
import { requireAuth, hasPermission } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { hashPassword } from '../lib/password';
import { sendEmail, inviteEmailTemplate } from '../lib/email';
import { env } from '../env';

const inviteUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  unitId: z.string().uuid(),
  roleId: z.string().uuid(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  isActive: z.boolean().optional(),
});

const addMembershipSchema = z.object({
  unitId: z.string().uuid(),
  roleId: z.string().uuid(),
});

const updateMembershipSchema = z.object({
  roleId: z.string().uuid(),
});

function generateTempPassword(): string {
  return randomBytes(9).toString('base64').replace(/[+/=]/g, '').slice(0, 12);
}

function userHasManagePermission(user: Parameters<typeof hasPermission>[0]): boolean {
  return user.memberships.some((m) => hasPermission(user, m.unitId, 'user.manage'));
}

export async function userRoutes(app: FastifyInstance): Promise<void> {
  app.get('/roles', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const roles = await prisma.role.findMany({
      where: { tenantId: user.tenantId },
      select: { id: true, name: true, description: true, isSystem: true },
      orderBy: { name: 'asc' },
    });
    return reply.send({ roles });
  });

  app.get('/users', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    if (!userHasManagePermission(user)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const users = await prisma.user.findMany({
      where: { tenantId: user.tenantId },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: {
          select: {
            id: true,
            unit: { select: { id: true, name: true } },
            role: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.send({ users });
  });

  app.post('/users', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = inviteUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { name, email, unitId, roleId } = parsed.data;
    if (!hasPermission(user, unitId, 'user.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const [unit, role, existing] = await Promise.all([
      prisma.unit.findFirst({ where: { id: unitId, tenantId: user.tenantId } }),
      prisma.role.findFirst({ where: { id: roleId, tenantId: user.tenantId } }),
      prisma.user.findUnique({ where: { email } }),
    ]);
    if (!unit || !role) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (existing) {
      return reply.code(409).send({ error: 'email_ja_cadastrado' });
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);

    const created = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { tenantId: user.tenantId, name, email, passwordHash },
      });
      await tx.membership.create({ data: { userId: newUser.id, unitId, roleId } });
      return newUser;
    });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'user.invited',
      entity: 'User',
      entityId: created.id,
      metadata: { email, roleId },
    });

    await sendEmail({
      to: email,
      subject: 'Você foi convidado para a equipe',
      html: inviteEmailTemplate(name, unit.name, email, tempPassword, env.corsOrigin),
    });

    return reply.code(201).send({ user: { id: created.id, name: created.name, email: created.email } });
  });

  app.patch('/users/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }
    if (!userHasManagePermission(user)) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const target = await prisma.user.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!target) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (id === user.id && parsed.data.isActive === false) {
      return reply.code(400).send({ error: 'nao_pode_desativar_a_si_mesmo' });
    }

    const updated = await prisma.user.update({ where: { id }, data: parsed.data });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'user.updated',
      entity: 'User',
      entityId: id,
      metadata: parsed.data,
    });

    return reply.send({
      user: { id: updated.id, name: updated.name, email: updated.email, isActive: updated.isActive },
    });
  });

  app.post('/users/:id/memberships', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = addMembershipSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }
    const { unitId, roleId } = parsed.data;
    if (!hasPermission(user, unitId, 'user.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const target = await prisma.user.findFirst({ where: { id, tenantId: user.tenantId } });
    if (!target) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    const [unit, role] = await Promise.all([
      prisma.unit.findFirst({ where: { id: unitId, tenantId: user.tenantId } }),
      prisma.role.findFirst({ where: { id: roleId, tenantId: user.tenantId } }),
    ]);
    if (!unit || !role) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const existing = await prisma.membership.findFirst({ where: { userId: id, unitId } });
    if (existing) {
      return reply.code(409).send({ error: 'membership_ja_existe' });
    }

    const membership = await prisma.membership.create({ data: { userId: id, unitId, roleId } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId,
      action: 'membership.created',
      entity: 'Membership',
      entityId: membership.id,
      metadata: { targetUserId: id, roleId },
    });

    return reply.code(201).send({ membership });
  });

  app.patch('/memberships/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };
    const parsed = updateMembershipSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }

    const membership = await prisma.membership.findFirst({ where: { id, user: { tenantId: user.tenantId } } });
    if (!membership) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, membership.unitId, 'user.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const role = await prisma.role.findFirst({ where: { id: parsed.data.roleId, tenantId: user.tenantId } });
    if (!role) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }

    const updated = await prisma.membership.update({ where: { id }, data: { roleId: parsed.data.roleId } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: membership.unitId,
      action: 'membership.updated',
      entity: 'Membership',
      entityId: id,
      metadata: { roleId: parsed.data.roleId },
    });

    return reply.send({ membership: updated });
  });

  app.delete('/memberships/:id', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const { id } = request.params as { id: string };

    const membership = await prisma.membership.findFirst({ where: { id, user: { tenantId: user.tenantId } } });
    if (!membership) {
      return reply.code(404).send({ error: 'nao_encontrado' });
    }
    if (!hasPermission(user, membership.unitId, 'user.manage')) {
      return reply.code(403).send({ error: 'sem_permissao' });
    }

    const membershipCount = await prisma.membership.count({ where: { userId: membership.userId } });
    if (membershipCount <= 1) {
      return reply.code(409).send({ error: 'ultimo_acesso_do_usuario' });
    }

    await prisma.membership.delete({ where: { id } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      unitId: membership.unitId,
      action: 'membership.removed',
      entity: 'Membership',
      entityId: id,
      metadata: { targetUserId: membership.userId },
    });

    return reply.send({ ok: true });
  });
}
