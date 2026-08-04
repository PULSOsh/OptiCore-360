import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '@opticore/database';
import { SESSION_COOKIE, verifySession } from './jwt';
import { hashDeviceKey } from './device-auth';

export type AuthenticatedUser = NonNullable<Awaited<ReturnType<typeof loadUser>>>;

export interface AuthenticatedDevice {
  deviceId: string;
  tenantId: string;
  unitId: string;
  purpose: string;
}

async function loadUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: { role: { include: { permissions: { include: { permission: true } } } }, unit: true },
      },
    },
  });
}

declare module 'fastify' {
  interface FastifyRequest {
    currentUser?: AuthenticatedUser;
    currentDevice?: AuthenticatedDevice;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[SESSION_COOKIE];
  const payload = token ? verifySession(token) : null;

  if (!payload) {
    reply.code(401).send({ error: 'nao_autenticado' });
    return reply;
  }

  const user = await loadUser(payload.sub);
  if (!user || !user.isActive) {
    reply.code(401).send({ error: 'nao_autenticado' });
    return reply;
  }

  request.currentUser = user;
}

export function hasPermission(user: AuthenticatedUser, unitId: string, permissionCode: string): boolean {
  return user.memberships.some(
    (membership) =>
      membership.unitId === unitId &&
      membership.role.permissions.some((rp) => rp.permission.code === permissionCode),
  );
}

export async function requireSuperAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = request.cookies[SESSION_COOKIE];
  const payload = token ? verifySession(token) : null;

  if (!payload) {
    reply.code(401).send({ error: 'nao_autenticado' });
    return reply;
  }

  const user = await loadUser(payload.sub);
  if (!user || !user.isActive || !user.isSuperAdmin) {
    reply.code(403).send({ error: 'sem_permissao' });
    return reply;
  }

  request.currentUser = user;
}

export function requirePermission(permissionCode: string, getUnitId: (request: FastifyRequest) => string) {
  return async function (request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = request.currentUser;
    if (!user) {
      reply.code(401).send({ error: 'nao_autenticado' });
      return reply;
    }
    const unitId = getUnitId(request);
    if (!hasPermission(user, unitId, permissionCode)) {
      reply.code(403).send({ error: 'sem_permissao' });
      return reply;
    }
  };
}

export async function requireDevice(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const header = request.headers['x-device-key'];
  const apiKey = Array.isArray(header) ? header[0] : header;

  if (!apiKey) {
    reply.code(401).send({ error: 'dispositivo_nao_autenticado' });
    return reply;
  }

  const device = await prisma.device.findUnique({ where: { apiKeyHash: hashDeviceKey(apiKey) } });
  if (!device || !device.isActive || device.revokedAt) {
    reply.code(401).send({ error: 'dispositivo_nao_autenticado' });
    return reply;
  }

  await prisma.device.update({ where: { id: device.id }, data: { lastUsedAt: new Date() } });

  request.currentDevice = {
    deviceId: device.id,
    tenantId: device.tenantId,
    unitId: device.unitId,
    purpose: device.purpose,
  };
}
