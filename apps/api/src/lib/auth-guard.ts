import type { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '@opticore/database';
import { SESSION_COOKIE, verifySession } from './jwt';

export type AuthenticatedUser = NonNullable<Awaited<ReturnType<typeof loadUser>>>;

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
