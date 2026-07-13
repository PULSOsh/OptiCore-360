import { createHash, randomBytes } from 'node:crypto';

import type { RequestHandler } from 'express';

import { prisma } from '../prisma';
import { AuthService } from './auth.service';
import { AUTH_COOKIE_NAME, cookieOptions, issueCsrfToken } from './auth.middleware';

const SESSION_LIFETIME_MS = 1000 * 60 * 60 * 8;
const auth = new AuthService();

function passwordIsValid(password: string): boolean {
  return password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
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
    response.json({ csrfToken, user: { id: user.id, name: user.name, role: user.role, mustChangePassword: user.mustChangePassword } });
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
  const user = request.auth;
  if (user === undefined) { response.status(401).json({ message: 'Autenticação necessária.' }); return; }
  response.json({ user });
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
    const csrfToken = issueCsrfToken(response);
    response.json({ csrfToken, message: 'Senha atualizada.' });
  } catch (error) { next(error); }
};

export const requestExternalPasswordReset: RequestHandler = async (request, response, next) => {
  try {
    const email = typeof request.body.email === 'string' ? request.body.email : '';
    const user = await auth.findUserByEmail(email);
    if (user !== null) await auth.audit('PASSWORD_RESET_REQUESTED', 'SystemUser', { entityId: user.id, userId: user.id });
    randomBytes(32); // entropy is intentionally never returned or persisted without an external delivery integration.
    response.status(202).json({ message: 'Se a conta existir, a solicitação será enviada pelo canal seguro configurado.' });
  } catch (error) { next(error); }
};
