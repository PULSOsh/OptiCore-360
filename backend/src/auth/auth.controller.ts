import { createHash, randomBytes } from 'node:crypto';

import type { RequestHandler } from 'express';

import { prisma } from '../prisma';
import { AuthService } from './auth.service';
import { AUTH_COOKIE_NAME, cookieOptions, issueCsrfToken } from './auth.middleware';

const SESSION_LIFETIME_MS = 1000 * 60 * 60 * 8;
const RESET_LIFETIME_MS = 1000 * 60 * 30;
const auth = new AuthService();

export function passwordIsValid(password: string): boolean {
  return password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}

function resetTokenHash(token: string): string { return createHash('sha256').update(token).digest('hex'); }

async function deliverResetToken(email: string, token: string): Promise<boolean> {
  const endpoint = process.env.PASSWORD_RESET_DELIVERY_URL?.trim();
  if (endpoint === undefined || endpoint.length === 0) return false;
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  const localDevelopmentReceiver = process.env.NODE_ENV !== 'production' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  const configuredHosts = process.env.PASSWORD_RESET_DELIVERY_ALLOWED_HOSTS?.split(',').map((host) => host.trim()).filter((host) => host.length > 0) ?? [];
  const deliveryCredential = process.env.PASSWORD_RESET_DELIVERY_TOKEN?.trim();
  if ((url.protocol !== 'https:' && !localDevelopmentReceiver) || (process.env.NODE_ENV === 'production' && (!configuredHosts.includes(url.hostname) || deliveryCredential === undefined || deliveryCredential.length === 0))) return false;
  const response = await fetch(url, { body: JSON.stringify({ email, token }), headers: { authorization: deliveryCredential === undefined || deliveryCredential.length === 0 ? '' : `Bearer ${deliveryCredential}`, 'content-type': 'application/json' }, method: 'POST', redirect: 'error' });
  return response.ok;
}

export const login: RequestHandler = async (request, response, next) => {
  try {
    const email = typeof request.body.email === 'string' ? request.body.email : '';
    const password = typeof request.body.password === 'string' ? request.body.password : '';
    const user = await auth.findUserByEmail(email);
    const valid = user !== null && user.active && user.passwordHash !== null && await auth.verifyPassword(user.passwordHash, password);
    if (!valid || user === null) {
      await auth.audit('LOGIN_FAILED', 'Authentication', { metadata: JSON.stringify({ emailHash: createHash('sha256').update(auth.normalizeEmail(email)).digest('hex') }) });
      response.status(401).json({ message: 'E-mail ou senha inválidos.' });
      return;
    }
    const token = await auth.createSession(user.id, new Date(Date.now() + SESSION_LIFETIME_MS));
    response.cookie(AUTH_COOKIE_NAME, token, cookieOptions());
    const csrfToken = issueCsrfToken(response);
    await auth.audit('LOGIN_SUCCEEDED', 'SystemUser', { entityId: user.id, userId: user.id });
    response.json({ csrfToken, user: { id: user.id, name: user.name, role: user.role, mustChangePassword: user.mustChangePassword, permissions: user.permissions || [] } });
  } catch (error) { next(error); }
};

export const logout: RequestHandler = async (request, response, next) => {
  try {
    if (request.auth !== undefined) {
      await prisma.authSession.updateMany({ where: { userId: request.auth.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await auth.audit('LOGOUT', 'SystemUser', { entityId: request.auth.id, userId: request.auth.id });
    }
    response.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
    response.status(204).end();
  } catch (error) { next(error); }
};

export const me: RequestHandler = (request, response) => {
  if (request.auth === undefined) { response.status(401).json({ message: 'Autenticação necessária.' }); return; }
  response.json({ user: request.auth });
};

export const csrf: RequestHandler = (_request, response) => { response.json({ csrfToken: issueCsrfToken(response) }); };

export const changePassword: RequestHandler = async (request, response, next) => {
  try {
    if (request.auth === undefined) { response.status(401).json({ message: 'Autenticação necessária.' }); return; }
    const password = typeof request.body.password === 'string' ? request.body.password : '';
    if (!passwordIsValid(password)) { response.status(400).json({ message: 'A senha deve ter ao menos 12 caracteres, maiúscula, minúscula, número e símbolo.' }); return; }
    await auth.replacePassword(request.auth.id, password);
    const token = await auth.createSession(request.auth.id, new Date(Date.now() + SESSION_LIFETIME_MS));
    response.cookie(AUTH_COOKIE_NAME, token, cookieOptions());
    response.json({ csrfToken: issueCsrfToken(response), message: 'Senha atualizada.' });
  } catch (error) { next(error); }
};

export const requestExternalPasswordReset: RequestHandler = async (request, response, next) => {
  try {
    const email = typeof request.body.email === 'string' ? request.body.email : '';
    const user = await auth.findUserByEmail(email);
    if (user !== null && user.emailNormalized !== null) {
      const token = randomBytes(32).toString('hex');
      const reset = await prisma.passwordResetToken.create({ data: { expiresAt: new Date(Date.now() + RESET_LIFETIME_MS), tokenHash: resetTokenHash(token), userId: user.id } });
      let delivered = false;
      try { delivered = await deliverResetToken(user.emailNormalized, token); } catch { delivered = false; }
      if (delivered) await auth.audit('PASSWORD_RESET_DELIVERED', 'SystemUser', { entityId: user.id, userId: user.id });
      else {
        await prisma.passwordResetToken.update({ where: { id: reset.id }, data: { consumedAt: new Date() } });
        await auth.audit('PASSWORD_RESET_DELIVERY_UNAVAILABLE', 'SystemUser', { entityId: user.id, userId: user.id });
      }
    }
    response.status(202).json({ message: 'Se a conta existir, a solicitação será processada pelo canal seguro configurado.' });
  } catch (error) { next(error); }
};

export const consumePasswordReset: RequestHandler = async (request, response, next) => {
  try {
    const token = typeof request.body.token === 'string' ? request.body.token : '';
    const password = typeof request.body.password === 'string' ? request.body.password : '';
    if (token.length !== 64 || !passwordIsValid(password)) { response.status(400).json({ message: 'Redefinição inválida ou expirada.' }); return; }
    const now = new Date();
    const reset = await prisma.passwordResetToken.findUnique({ where: { tokenHash: resetTokenHash(token) } });
    if (reset === null || reset.consumedAt !== null || reset.expiresAt.getTime() <= now.getTime()) { response.status(400).json({ message: 'Redefinição inválida ou expirada.' }); return; }
    const consumed = await prisma.$transaction(async (transaction) => {
      const result = await transaction.passwordResetToken.updateMany({ where: { consumedAt: null, expiresAt: { gt: now }, id: reset.id }, data: { consumedAt: now } });
      if (result.count !== 1) return false;
      await transaction.systemUser.update({ where: { id: reset.userId }, data: { mustChangePassword: false, passwordHash: await auth.hashPassword(password) } });
      await transaction.authSession.updateMany({ where: { revokedAt: null, userId: reset.userId }, data: { revokedAt: now } });
      return true;
    });
    if (!consumed) { response.status(400).json({ message: 'Redefinição inválida ou expirada.' }); return; }
    await auth.audit('PASSWORD_RESET_CONSUMED', 'SystemUser', { entityId: reset.userId, userId: reset.userId });
    response.status(204).end();
  } catch (error) { next(error); }
};
