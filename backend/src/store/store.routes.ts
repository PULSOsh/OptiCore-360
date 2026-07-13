import { Router } from 'express';
import multer from 'multer';

import { requireRole } from '../auth/auth.middleware';
import { downloadLogo, getIdentity, updateIdentity, uploadLogo } from './store.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

export const storeRouter = Router();

// Any authenticated user can read the store identity
storeRouter.get('/identity', getIdentity);
storeRouter.get('/logo', downloadLogo);

// Only ADMIN can update identity and upload logo
storeRouter.put('/identity', requireRole('ADMIN'), updateIdentity);
storeRouter.post('/logo', requireRole('ADMIN'), upload.single('logo'), uploadLogo);
