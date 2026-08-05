import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, TenantPlan, TenantStatus, UnitType, SYSTEM_ROLES } from '@opticore/database';
import { hashPassword, verifyPassword } from '../lib/password';
import { SESSION_COOKIE, signSession } from '../lib/jwt';
import { requireAuth } from '../lib/auth-guard';
import { writeAudit } from '../lib/audit';
import { sendEmail, welcomeEmailTemplate } from '../lib/email';
import { env } from '../env';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const registerSchema = z.object({
  companyName: z.string().min(2),
  unitName: z.string().min(2).default('Matriz'),
  userName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 12,
  };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }
    const { companyName, unitName, userName, email, password } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: 'email_ja_cadastrado' });
    }

    const trialEndsAt = new Date(Date.now() + env.trialDays * 24 * 60 * 60 * 1000);
    const passwordHash = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name: companyName, plan: TenantPlan.BASICO, status: TenantStatus.TRIAL, trialEndsAt },
      });

      const unit = await tx.unit.create({
        data: { tenantId: tenant.id, name: unitName, type: UnitType.MATRIZ },
      });

      const roleIdByName = new Map<string, string>();
      for (const systemRole of SYSTEM_ROLES) {
        const role = await tx.role.create({
          data: {
            tenantId: tenant.id,
            name: systemRole.name,
            description: systemRole.description,
            isSystem: true,
          },
        });
        roleIdByName.set(systemRole.name, role.id);

        for (const permissionCode of new Set(systemRole.permissions)) {
          const permission = await tx.permission.findUnique({ where: { code: permissionCode } });
          if (permission) {
            await tx.rolePermission.create({
              data: { roleId: role.id, permissionId: permission.id },
            });
          }
        }
      }

      const ownerRoleId = roleIdByName.get('Proprietário')!;

      const user = await tx.user.create({
        data: { tenantId: tenant.id, name: userName, email, passwordHash },
      });

      await tx.membership.create({
        data: { userId: user.id, unitId: unit.id, roleId: ownerRoleId },
      });

      return { tenant, unit, user };
    });

    await writeAudit({
      tenantId: result.tenant.id,
      userId: result.user.id,
      unitId: result.unit.id,
      action: 'tenant.created',
      entity: 'Tenant',
      entityId: result.tenant.id,
    });

    const token = signSession({ sub: result.user.id, tenantId: result.tenant.id });
    reply.setCookie(SESSION_COOKIE, token, cookieOptions());

    await sendEmail({
      to: result.user.email,
      subject: 'Bem-vindo(a) ao OptiCore 360',
      html: welcomeEmailTemplate(result.user.name, result.tenant.name),
    });

    return reply.code(201).send({
      tenant: { id: result.tenant.id, name: result.tenant.name, status: result.tenant.status },
      unit: { id: result.unit.id, name: result.unit.name },
      user: { id: result.user.id, name: result.user.name, email: result.user.email },
    });
  });

  app.post(
    '/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos' });
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return reply.code(401).send({ error: 'credenciais_invalidas' });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      return reply.code(423).send({ error: 'conta_bloqueada', lockedUntil: user.lockedUntil });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= MAX_LOGIN_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
        },
      });
      await writeAudit({
        tenantId: user.tenantId,
        userId: user.id,
        action: shouldLock ? 'auth.locked' : 'auth.login_failed',
        entity: 'User',
        entityId: user.id,
      });
      return reply.code(401).send({ error: 'credenciais_invalidas' });
    }

    if (!user.isActive) {
      return reply.code(403).send({ error: 'usuario_inativo' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    await writeAudit({ tenantId: user.tenantId, userId: user.id, action: 'auth.login', entity: 'User', entityId: user.id });

    const token = signSession({ sub: user.id, tenantId: user.tenantId });
    reply.setCookie(SESSION_COOKIE, token, cookieOptions());

      return reply.send({ user: { id: user.id, name: user.name, email: user.email } });
    },
  );

  app.post('/auth/logout', { preHandler: requireAuth }, async (request, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.send({ ok: true });
  });

  app.get('/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId } });
    const permissions = Array.from(
      new Set(user.memberships.flatMap((m) => m.role.permissions.map((rp) => rp.permission.code))),
    );
    return reply.send({
      user: { id: user.id, name: user.name, email: user.email, isSuperAdmin: user.isSuperAdmin },
      tenant: tenant ? { id: tenant.id, name: tenant.name, plan: tenant.plan, status: tenant.status } : null,
      memberships: user.memberships.map((m) => ({
        unit: { id: m.unit.id, name: m.unit.name, type: m.unit.type },
        role: { id: m.role.id, name: m.role.name },
        permissions: m.role.permissions.map((rp) => rp.permission.code),
      })),
      permissions,
    });
  });

  const changePasswordSchema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8),
  });

  app.patch('/auth/password', { preHandler: requireAuth }, async (request, reply) => {
    const user = request.currentUser!;
    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'dados_invalidos', details: parsed.error.flatten() });
    }

    const valid = await verifyPassword(user.passwordHash, parsed.data.currentPassword);
    if (!valid) {
      return reply.code(400).send({ error: 'senha_atual_incorreta' });
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    await writeAudit({
      tenantId: user.tenantId,
      userId: user.id,
      action: 'auth.password_changed',
      entity: 'User',
      entityId: user.id,
    });

    return reply.send({ ok: true });
  });
}
