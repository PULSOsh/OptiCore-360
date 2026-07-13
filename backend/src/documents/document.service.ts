import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import bwipjs from 'bwip-js';
import { prisma } from '../prisma';

export class DocumentDomainError extends Error {
  constructor(message: string, public readonly statusCode: number = 400) {
    super(message);
    this.name = 'DocumentDomainError';
  }
}

export async function captureSnapshot(input: {
  storeId: string;
  type: string; // e.g. 'RECEIPT', 'QUOTE', 'REPAIR_ORDER'
  referenceType: string; // e.g. 'Order', 'RepairOrder'
  referenceId: string;
  data: any;
  actorId?: string;
  tx?: any;
}) {
  const db = input.tx || prisma;
  const snapshotJson = JSON.stringify(input.data);
  const contentHash = crypto.createHash('sha256').update(snapshotJson).digest('hex');

  // Check if latest version has the exact same hash
  const latest = await db.documentSnapshot.findFirst({
    where: { referenceType: input.referenceType, referenceId: input.referenceId },
    orderBy: { version: 'desc' },
  });

  if (latest && latest.contentHash === contentHash) {
    return latest;
  }

  const version = latest ? latest.version + 1 : 1;

  const snapshot = await db.documentSnapshot.create({
    data: {
      storeId: input.storeId,
      type: input.type,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      version,
      contentHash,
      snapshotJson,
      generatedBy: input.actorId,
    },
  });

  await db.documentAudit.create({
    data: {
      snapshotId: snapshot.id,
      action: 'CAPTURED',
      actorId: input.actorId,
    },
  });

  return snapshot;
}

export async function generateDocumentPdf(snapshotId: string): Promise<Buffer> {
  const snapshot = await prisma.documentSnapshot.findUnique({
    where: { id: snapshotId },
  });
  
  if (!snapshot) {
    throw new DocumentDomainError('Documento não encontrado', 404);
  }

  const data = JSON.parse(snapshot.snapshotJson);
  let store: any = null;
  if (snapshot.storeId) {
    store = await prisma.store.findUnique({ where: { id: snapshot.storeId } });
  }

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      if (store) {
        doc.fontSize(20).text(store.name || 'Loja', { align: 'center' });
        doc.fontSize(10).text(`CNPJ: ${store.cnpj || 'Não informado'}`, { align: 'center' });
        doc.moveDown();
      }

      doc.fontSize(16).text(`${snapshot.type} #${snapshot.referenceId.slice(0,8).toUpperCase()}`, { align: 'center' });
      doc.moveDown();

      // Content
      doc.fontSize(12).text(`Data: ${new Date(snapshot.createdAt).toLocaleString('pt-BR')}`);
      doc.moveDown();
      
      doc.fontSize(10).text(JSON.stringify(data, null, 2));

      // Barcode using bwip-js
      const barcodeValue = snapshot.referenceId.replace(/-/g, '').slice(0, 12);
      bwipjs.toBuffer({
        bcid: 'code128',
        text: barcodeValue,
        scale: 2,
        height: 10,
        includetext: true,
        textxalign: 'center',
      }, (err, png) => {
        if (!err && png) {
          doc.moveDown();
          doc.image(png, { fit: [200, 50], align: 'center' });
        }
        doc.end();
      });
    } catch (err) {
      reject(err);
    }
  });
}

export async function markDocumentCancelledByReference(referenceType: string, referenceId: string, actorId?: string, tx?: any) {
  const db = tx || prisma;
  const snapshot = await db.documentSnapshot.findFirst({
    where: { referenceType, referenceId },
    orderBy: { version: 'desc' },
  });
  if (snapshot && snapshot.status !== 'CANCELLED') {
    await db.documentSnapshot.update({
      where: { id: snapshot.id },
      data: { status: 'CANCELLED' },
    });
    await db.documentAudit.create({
      data: { snapshotId: snapshot.id, action: 'CANCELLED', actorId },
    });
  }
}

export async function markDocumentCancelled(snapshotId: string, actorId?: string) {
  const snapshot = await prisma.documentSnapshot.update({
    where: { id: snapshotId },
    data: { status: 'CANCELLED' },
  });
  await prisma.documentAudit.create({
    data: {
      snapshotId,
      action: 'CANCELLED',
      actorId,
    },
  });
  return snapshot;
}
