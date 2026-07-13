import { createHash, randomBytes } from 'node:crypto';

import type { NextFunction, Request, RequestHandler, Response } from 'express';

import { prisma } from '../prisma';

export const AUTH_COOKIE_NAME = 'opticore_session';
export const CSRF_COOKIE_NAME = 'opticore_csrf';

export type ApplicationRole = 'ADMIN' | 'CONSULTANT' | 'MARKETING';

export interface RequestAuth {
  email: string;
  id: string;
  mustChangePassword: boolean;
  name: string;
  role: ApplicationRole;
  storeId: string;
  storeMemberId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: RequestAuth;
    }
  }
}

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isRole(role: string): role is ApplicationRole {
  return role === 'ADMIN' || role === 'CONSULTANT' || role === 'MARKETING';
}

export function cookieOptions(): { domain?: string; httpOnly: true; sameSite: 'lax'; secure: boolean; signed: true } {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  return { ...(domain === undefined || domain.length === 0 ? {} : { domain }), httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production', signed: true };
}

export function csrfCookieOptions(): { domain?: string; httpOnly: false; sameSite: 'lax'; secure: boolean; signed: true } {
  const options = cookieOptions();
  return { ...options, httpOnly: false };
}

export function issueCsrfToken(response: Response): string {
  const token = randomBytes(32).toString('hex');
  response.cookie(CSRF_COOKIE_NAME, token, csrfCookieOptions());
  return token;
}

export const requireAuthenticated: RequestHandler = async (request, response, next) => {
  try {
    const token = request.signedCookies[AUTH_COOKIE_NAME];
    if (typeof token !== 'string' || token.length === 0) {
      response.status(401).json({ message: 'Autenticação necessária.' });
      return;
    }
    const session = await prisma.authSession.findUnique({
      where: { tokenHash: tokenHash(token) },
      include: { user: true },
    });
    if (session === null || session.revokedAt !== null || session.expiresAt.getTime() <= Date.now() || !session.user.active || session.user.emailNormalized === null || !isRole(session.user.role)) {
      response.status(401).json({ message: 'Sessão inválida ou expirada.' });
      return;
    }
    const membership = await prisma.storeMember.findFirst({
      where: { userId: session.user.id, active: true },
      select: { id: true, storeId: true },
    });
    if (membership === null) {
      response.status(403).json({ message: 'Nenhuma loja vinculada ao usuário.' });
      return;
    }
    request.auth = {
      email: session.user.emailNormalized,
      id: session.user.id,
      mustChangePassword: session.user.mustChangePassword,
      name: session.user.name,
      role: session.user.role,
      storeId: membership.storeId,
      storeMemberId: membership.id,
    };
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...roles: readonly ApplicationRole[]): RequestHandler {
  return (request, response, next) => {
    if (request.auth === undefined) {
      response.status(401).json({ message: 'Autenticação necessária.' });
      return;
    }
    if (!roles.includes(request.auth.role)) {
      response.status(403).json({ message: 'Você não tem permissão para esta ação.' });
      return;
    }
    next();
  };
}

export const requireCsrf: RequestHandler = (request, response, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    next();
    return;
  }
  const cookieToken = request.signedCookies[CSRF_COOKIE_NAME];
  const headerToken = request.get('x-csrf-token');
  if (typeof cookieToken !== 'string' || headerToken === undefined || cookieToken !== headerToken) {
    response.status(403).json({ message: 'Token CSRF inválido.' });
    return;
  }
  next();
};

export const requirePasswordChangeCompleted: RequestHandler = (request, response, next) => {
  if (request.auth?.mustChangePassword !== true) { next(); return; }
  response.status(403).json({ message: 'Altere sua senha temporária antes de acessar operações.' });
};

export function ownOrAdmin(paramName: string): RequestHandler {
  return (request, response, next) => {
    if (request.auth === undefined) {
      response.status(401).json({ message: 'Autenticação necessária.' });
      return;
    }
    if (request.auth.role === 'ADMIN' || request.params[paramName] === request.auth.id) {
      next();
      return;
    }
    response.status(403).json({ message: 'Você só pode acessar seus próprios recursos.' });
  };
}

export function ignoreAsync(handler: (request: Request, response: Response, next: NextFunction) => Promise<void>): RequestHandler {
  return (request, response, next) => { void handler(request, response, next); };
}
