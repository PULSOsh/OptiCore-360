import { Router } from 'express';

import { changePassword, consumePasswordReset, csrf, login, logout, me, requestExternalPasswordReset } from './auth.controller';
import { requireAuthenticated, requireCsrf } from './auth.middleware';
import { createLoginThrottle, type LoginThrottleStore } from './auth.throttle';

export function createAuthRouter(store?: LoginThrottleStore): Router {
  const authRouter = Router();
  const loginThrottle = createLoginThrottle(store);
  authRouter.post('/login', loginThrottle, login);
  authRouter.post('/password-reset', loginThrottle, requestExternalPasswordReset);
  authRouter.post('/password-reset/consume', loginThrottle, consumePasswordReset);
  authRouter.get('/csrf', requireAuthenticated, csrf);
  authRouter.get('/me', requireAuthenticated, me);
  authRouter.post('/logout', requireAuthenticated, requireCsrf, logout);
  authRouter.post('/change-password', requireAuthenticated, requireCsrf, changePassword);
  return authRouter;
}
