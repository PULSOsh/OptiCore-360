import { Router } from 'express';
import { requireAuthenticated } from '../auth/auth.middleware';
import { downloadDocument, getDocumentByReference } from './document.controller';

export const documentRouter = Router();

documentRouter.use(requireAuthenticated);

documentRouter.get('/:snapshotId/download', downloadDocument);
documentRouter.get('/reference/:referenceId', getDocumentByReference);
