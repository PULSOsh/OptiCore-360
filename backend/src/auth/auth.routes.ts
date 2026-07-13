import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { changePassword, consumePasswordReset, csrf, login, logout, me, requestExternalPasswordReset } from './auth.controller';
import { requireAuthenticated, requireCsrf } from './auth.middleware';

export const authRouter = Router();
const loginThrottle = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, keyGenerator: (request) => `${request.ip}:${String(request.body.email ?? '').trim().toLocaleLowerCase('en-US')}`, message: { message: 'Muitas tentativas. Tente novamente mais tarde.' } });

authRouter.post('/login', loginThrottle, login);
authRouter.post('/password-reset', loginThrottle, requestExternalPasswordReset);
authRouter.post('/password-reset/consume', loginThrottle, consumePasswordReset);
authRouter.get('/csrf', requireAuthenticated, csrf);
authRouter.get('/me', requireAuthenticated, me);
authRouter.post('/logout', requireAuthenticated, requireCsrf, logout);
authRouter.post('/change-password', requireAuthenticated, requireCsrf, changePassword);
