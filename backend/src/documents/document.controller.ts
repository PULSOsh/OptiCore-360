import type { Request, Response, NextFunction } from 'express';
import { generateDocumentPdf } from './document.service';
import { prisma } from '../prisma';

export async function downloadDocument(request: Request, response: Response, next: NextFunction) {
  try {
    const snapshotId = request.params.snapshotId as string;
    
    // Authorization check
    const snapshot = await prisma.documentSnapshot.findUnique({
      where: { id: snapshotId },
    });

    if (!snapshot) {
      response.status(404).json({ message: 'Documento não encontrado.' });
      return;
    }

    if (snapshot.storeId !== request.auth?.storeId) {
      response.status(403).json({ message: 'Acesso negado ao documento.' });
      return;
    }

    const pdfBuffer = await generateDocumentPdf(snapshotId);

    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `inline; filename="doc-${snapshot.referenceId}.pdf"`);
    response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.send(pdfBuffer);
    
    // Audit the download action asynchronously
    await prisma.documentAudit.create({
      data: {
        snapshotId,
        action: 'DOWNLOADED',
        actorId: request.auth.id,
      },
    }).catch(err => console.error('Failed to audit document download:', err));

  } catch (error) {
    next(error);
  }
}

export async function getDocumentByReference(request: Request, response: Response, next: NextFunction) {
  try {
    const referenceId = request.params.referenceId as string;
    
    const snapshot = await prisma.documentSnapshot.findFirst({
      where: { 
        referenceId, 
        storeId: request.auth!.storeId 
      },
      orderBy: { version: 'desc' },
    });

    if (!snapshot) {
      response.status(404).json({ message: 'Documento não encontrado.' });
      return;
    }

    response.json({
      id: snapshot.id,
      type: snapshot.type,
      version: snapshot.version,
      createdAt: snapshot.createdAt,
      status: snapshot.status,
    });
  } catch (error) {
    next(error);
  }
}
