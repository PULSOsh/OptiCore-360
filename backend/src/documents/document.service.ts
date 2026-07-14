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
  actorId?: string | null;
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
      generatedBy: input.actorId || null,
    },
  });

  await db.documentAudit.create({
    data: {
      snapshotId: snapshot.id,
      action: 'CAPTURED',
      actorId: input.actorId || null,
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

      const currency = (cents: number | undefined | null) => {
        if (typeof cents !== 'number') return 'R$ 0,00';
        return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      };

      const dateStr = (d: string | Date | null) => d ? new Date(d).toLocaleDateString('pt-BR') : '';

      // --- Header ---
      doc.fontSize(22).font('Helvetica-Bold').text(store?.name || 'Ótica Principal', { align: 'center' });
      doc.fontSize(10).font('Helvetica').text(`CNPJ: ${store?.cnpj || 'Não informado'}`, { align: 'center' });
      doc.moveDown(1.5);

      const isQuote = snapshot.type === 'QUOTE';
      const docTitle = isQuote ? 'ORÇAMENTO' : 'COMPROVANTE DE VENDA';
      const docNumber = data.saleNumber || data.osNumber || `#${snapshot.referenceId.slice(0, 8).toUpperCase()}`;

      doc.fontSize(16).font('Helvetica-Bold').text(`${docTitle} - ${docNumber}`, { align: 'center' });
      doc.fontSize(10).font('Helvetica').text(`Emitido em: ${new Date(snapshot.createdAt).toLocaleString('pt-BR')}`, { align: 'center' });
      doc.moveDown(2);

      // --- Customer & Sale Info ---
      doc.font('Helvetica-Bold').fontSize(12).text('DADOS DO CLIENTE E DA VENDA');
      doc.moveTo(50, doc.y + 5).lineTo(545, doc.y + 5).stroke();
      doc.moveDown(1);

      doc.font('Helvetica-Bold').fontSize(10).text('Cliente: ', { continued: true }).font('Helvetica').text(data.customer?.name || 'Consumidor Final');
      if (data.customer?.cpf) {
        doc.font('Helvetica-Bold').text('CPF: ', { continued: true }).font('Helvetica').text(data.customer.cpf);
      }
      if (data.customer?.phone) {
        doc.font('Helvetica-Bold').text('Telefone: ', { continued: true }).font('Helvetica').text(data.customer.phone);
      }
      doc.font('Helvetica-Bold').text('Vendedor: ', { continued: true }).font('Helvetica').text(data.sellerName || 'Não informado');
      doc.font('Helvetica-Bold').text('Status: ', { continued: true }).font('Helvetica').text(data.status || 'N/A');
      doc.moveDown(1.5);

      // --- Items Table ---
      doc.font('Helvetica-Bold').fontSize(12).text('PRODUTOS');
      doc.moveTo(50, doc.y + 5).lineTo(545, doc.y + 5).stroke();
      doc.moveDown(1);

      let currentY = doc.y;
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Qtd', 50, currentY, { width: 30 });
      doc.text('Descrição', 90, currentY, { width: 250 });
      doc.text('V. Unitário', 350, currentY, { width: 90, align: 'right' });
      doc.text('Total', 450, currentY, { width: 95, align: 'right' });
      doc.y = currentY + 15;
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
      doc.y += 10;

      doc.font('Helvetica').fontSize(10);
      const items = Array.isArray(data.items) && data.items.length > 0 
        ? data.items 
        : [{ quantity: 1, description: data.product || data.itemDescription || data.reportedIssue || 'Produto Genérico', priceCents: data.totalCents || data.estimateCents || 0, totalCents: data.totalCents || data.estimateCents || 0 }];

      items.forEach((item: any) => {
        const desc = item.description || item.product || item.reportedIssue || '-';
        const textHeight = Math.max(doc.heightOfString(desc, { width: 250 }), 15);
        
        if (doc.y + textHeight + 20 > 750) {
          doc.addPage();
          doc.y = 50;
          doc.font('Helvetica-Bold').fontSize(10);
          doc.text('Qtd', 50, doc.y, { width: 30 });
          doc.text('Descrição (Cont.)', 90, doc.y, { width: 250 });
          doc.text('V. Unitário', 350, doc.y, { width: 90, align: 'right' });
          doc.text('Total', 450, doc.y, { width: 95, align: 'right' });
          doc.y += 15;
          doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
          doc.y += 10;
          doc.font('Helvetica').fontSize(10);
        }

        const startY = doc.y;
        doc.text(String(item.quantity || 1), 50, startY, { width: 30, align: 'left' });
        doc.text(desc, 90, startY, { width: 250, align: 'left' });
        
        const unit = item.priceCents !== undefined ? item.priceCents : item.totalCents;
        const lineTotal = item.totalCents !== undefined ? item.totalCents : (item.priceCents || 0) * (item.quantity || 1);
        
        doc.text(currency(unit), 350, startY, { width: 90, align: 'right' });
        doc.text(currency(lineTotal), 450, startY, { width: 95, align: 'right' });
        
        doc.y = startY + textHeight + 10;
      });

      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
      doc.y += 15;

      // --- Totals ---
      if (doc.y + 80 > 780) { doc.addPage(); doc.y = 50; }
      
      let totalsY = doc.y;
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Subtotal:', 350, totalsY, { width: 80, align: 'right' });
      doc.font('Helvetica').text(currency(data.subtotalCents || data.totalCents || data.estimateCents || 0), 430, totalsY, { width: 115, align: 'right' });
      
      if (data.discountCents > 0) {
        totalsY += 15;
        doc.font('Helvetica-Bold').text('Desconto:', 350, totalsY, { width: 80, align: 'right' });
        doc.font('Helvetica').text(`- ${currency(data.discountCents)}`, 430, totalsY, { width: 115, align: 'right' });
      }
      
      totalsY += 20;
      doc.font('Helvetica-Bold').fontSize(12).text('Total:', 350, totalsY, { width: 80, align: 'right' });
      doc.text(currency(data.totalCents !== undefined ? data.totalCents : data.estimateCents || 0), 430, totalsY, { width: 115, align: 'right' });
      
      doc.y = totalsY + 30;

      // --- Financial Info ---
      if (!isQuote && data.paidCents !== undefined) {
        if (doc.y + 60 > 780) { doc.addPage(); doc.y = 50; }
        doc.font('Helvetica-Bold').fontSize(10).text('RESUMO FINANCEIRO');
        doc.moveTo(50, doc.y + 5).lineTo(545, doc.y + 5).stroke();
        doc.moveDown(1);

        doc.font('Helvetica-Bold').text('Total Pago: ', { continued: true }).font('Helvetica').text(currency(data.paidCents));
        doc.font('Helvetica-Bold').text('Saldo Devedor: ', { continued: true }).font('Helvetica').text(currency(data.balanceCents || 0));

        if (data.installments && data.installments.length > 0) {
          doc.moveDown(0.5);
          doc.font('Helvetica-Bold').text('Parcelas:');
          data.installments.forEach((inst: any, idx: number) => {
            if (doc.y + 20 > 780) { doc.addPage(); doc.y = 50; }
            const statusStr = inst.status === 'PAID' ? '(Pago)' : '(Pendente)';
            doc.font('Helvetica').text(`  ${idx + 1}ª parcela - ${dateStr(inst.dueDate)} - ${currency(inst.amountCents)} ${statusStr}`);
          });
        }
        doc.moveDown(1);
      }

      // --- Footer / Barcode ---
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
          if (doc.y + 100 > 780) { doc.addPage(); doc.y = 50; }
          doc.moveDown(2);
          doc.image(png, { fit: [200, 50], align: 'center' });
        }
        doc.end();
      });
    } catch (err) {
      reject(err);
    }
  });
}

export async function markDocumentCancelledByReference(referenceType: string, referenceId: string, actorId?: string | null, tx?: any) {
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
      data: { snapshotId: snapshot.id, action: 'CANCELLED', actorId: actorId || null },
    });
  }
}

export async function markDocumentCancelled(snapshotId: string, actorId?: string | null) {
  const snapshot = await prisma.documentSnapshot.update({
    where: { id: snapshotId },
    data: { status: 'CANCELLED' },
  });
  await prisma.documentAudit.create({
    data: {
      snapshotId,
      action: 'CANCELLED',
      ...(actorId ? { actorId } : {}),
    },
  });
  return snapshot;
}
