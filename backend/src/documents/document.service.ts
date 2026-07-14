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

      // --- Colors & Styling Tokens ---
      const brandPrimary = '#0F766E';
      const textPrimary = '#1E293B';
      const textSecondary = '#64748B';
      const borderColor = '#E2E8F0';
      const bgSoft = '#F8FAFC';
      const successColor = '#10B981';

      // --- Helpers ---
      const drawBox = (x: number, y: number, w: number, h: number, title: string, iconChar: string = '') => {
        doc.roundedRect(x, y, w, h, 8).fillAndStroke(bgSoft, borderColor);
        doc.moveTo(x, y + 30).lineTo(x + w, y + 30).stroke(borderColor);
        doc.fill(brandPrimary).fontSize(10).font('Helvetica-Bold').text(title, x + 15, y + 10);
        return y + 30; // Returns content start Y
      };

      const isQuote = snapshot.type === 'QUOTE';
      const docTitle = isQuote ? 'ORÇAMENTO' : 'COMPROVANTE DE VENDA';
      const docNumber = data.saleNumber || data.osNumber || `#${snapshot.referenceId.slice(0, 8).toUpperCase()}`;

      // --- Header Area ---
      // Logo text
      doc.fontSize(22).font('Helvetica-Bold').fillColor(textPrimary).text(store?.name || 'Ótica SOS Ribeiro', 50, 50);
      doc.fontSize(10).font('Helvetica').fillColor(brandPrimary).text('Cuidando da sua visão, todos os dias.', 50, 75);
      
      // Right Side
      doc.fontSize(14).font('Helvetica-Bold').fillColor(textPrimary).text(docTitle, 300, 50, { width: 245, align: 'right' });
      doc.fontSize(10).font('Helvetica').fillColor(textSecondary).text('Código da venda', 300, 70, { width: 245, align: 'right' });
      doc.fontSize(12).font('Helvetica-Bold').fillColor(textPrimary).text(docNumber, 300, 85, { width: 245, align: 'right' });
      doc.fontSize(10).font('Helvetica').fillColor(textSecondary).text(`Emitido em: ${new Date(snapshot.createdAt).toLocaleString('pt-BR')}`, 300, 105, { width: 245, align: 'right' });

      // Bottom border for header
      doc.moveTo(50, 130).lineTo(545, 130).lineWidth(2).stroke(brandPrimary);
      doc.lineWidth(1); // Reset line width
      
      // Status Badge
      doc.roundedRect(400, 145, 145, 25, 4).fillAndStroke('#D1FAE5', successColor);
      doc.fill(successColor).fontSize(10).font('Helvetica-Bold').text('VENDA CONFIRMADA', 400, 153, { width: 145, align: 'center' });

      doc.y = 190;

      // --- Customer & Sale Info Grid ---
      const boxWidth = 237.5;
      const boxHeight = 90;
      
      // Customer Box
      let cY = drawBox(50, doc.y, boxWidth, boxHeight, 'DADOS DO CLIENTE');
      doc.fontSize(9).font('Helvetica-Bold').fillColor(textSecondary).text('Cliente:', 65, cY + 15).font('Helvetica').fillColor(textPrimary).text(data.customer?.name || 'Consumidor Final', 120, cY + 15);
      doc.fontSize(9).font('Helvetica-Bold').fillColor(textSecondary).text('Telefone:', 65, cY + 35).font('Helvetica').fillColor(textPrimary).text(data.customer?.phone || 'Não informado', 120, cY + 35);
      doc.fontSize(9).font('Helvetica-Bold').fillColor(textSecondary).text('CPF:', 65, cY + 55).font('Helvetica').fillColor(textPrimary).text(data.customer?.cpf || 'Não informado', 120, cY + 55);

      // Sale Box
      let sY = drawBox(307.5, doc.y, boxWidth, boxHeight, 'DADOS DA VENDA');
      doc.fontSize(9).font('Helvetica-Bold').fillColor(textSecondary).text('Vendedor:', 322.5, sY + 15).font('Helvetica').fillColor(textPrimary).text(data.sellerName || 'Não informado', 380, sY + 15);
      doc.fontSize(9).font('Helvetica-Bold').fillColor(textSecondary).text('Status:', 322.5, sY + 35).font('Helvetica-Bold').fillColor(successColor).text(data.status || 'Confirmada', 380, sY + 35);

      doc.y += boxHeight + 20;

      // --- Products Table ---
      doc.roundedRect(50, doc.y, 495, 25, 4).fill(brandPrimary);
      doc.fill('#FFFFFF').fontSize(10).font('Helvetica-Bold');
      doc.text('Qtd', 65, doc.y + 8, { width: 30 });
      doc.text('Descrição', 100, doc.y + 8, { width: 220 });
      doc.text('Valor bruto', 320, doc.y + 8, { width: 70, align: 'right' });
      doc.text('Desconto', 390, doc.y + 8, { width: 70, align: 'right' });
      doc.text('Total líquido', 460, doc.y + 8, { width: 75, align: 'right' });
      
      doc.y += 25;

      const items = Array.isArray(data.items) && data.items.length > 0 
        ? data.items 
        : [{ quantity: 1, description: data.product || data.itemDescription || data.reportedIssue || 'Produto Genérico', priceCents: data.totalCents || data.estimateCents || 0, totalCents: data.totalCents || data.estimateCents || 0 }];

      doc.fontSize(10).font('Helvetica');
      
      items.forEach((item: any, idx: number) => {
        const desc = item.description || item.product || item.reportedIssue || '-';
        const textHeight = Math.max(doc.heightOfString(desc, { width: 220 }), 15);
        
        if (doc.y + textHeight + 20 > 750) {
          doc.addPage();
          doc.y = 50;
          // Redraw header
          doc.roundedRect(50, doc.y, 495, 25, 4).fill(brandPrimary);
          doc.fill('#FFFFFF').fontSize(10).font('Helvetica-Bold');
          doc.text('Qtd', 65, doc.y + 8, { width: 30 });
          doc.text('Descrição (Cont.)', 100, doc.y + 8, { width: 220 });
          doc.text('Valor bruto', 320, doc.y + 8, { width: 70, align: 'right' });
          doc.text('Desconto', 390, doc.y + 8, { width: 70, align: 'right' });
          doc.text('Total líquido', 460, doc.y + 8, { width: 75, align: 'right' });
          doc.y += 25;
          doc.font('Helvetica');
        }

        const startY = doc.y + 10;
        
        const unit = item.priceCents !== undefined ? item.priceCents : (item.unitPriceCents || item.totalCents);
        const discount = item.discountCents || 0;
        const lineTotal = item.totalCents !== undefined ? item.totalCents : (unit * (item.quantity || 1) - discount);
        
        doc.fillColor(textPrimary).text(String(item.quantity || 1), 65, startY, { width: 30 });
        doc.font('Helvetica-Bold').text(desc, 100, startY, { width: 220 });
        doc.font('Helvetica').fillColor(textSecondary).text(currency(unit), 320, startY, { width: 70, align: 'right' });
        doc.text(currency(discount), 390, startY, { width: 70, align: 'right' });
        doc.font('Helvetica-Bold').fillColor(textPrimary).text(currency(lineTotal), 460, startY, { width: 75, align: 'right' });
        
        doc.y = startY + textHeight + 10;
        
        // Draw line separator if not last item
        if (idx < items.length - 1) {
          doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke(borderColor);
        }
      });
      
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke(borderColor);
      doc.y += 20;

      // --- Financial Summary ---
      if (doc.y + 150 > 750) { doc.addPage(); doc.y = 50; }

      const summaryY = doc.y;
      
      doc.roundedRect(295, summaryY, 250, 140, 8).fillAndStroke(bgSoft, borderColor);
      doc.fill(brandPrimary).fontSize(10).font('Helvetica-Bold').text('RESUMO FINANCEIRO', 310, summaryY + 15);
      
      let sy = summaryY + 40;
      doc.fill(textSecondary).fontSize(10).font('Helvetica-Bold').text('Subtotal:', 310, sy);
      doc.fill(textPrimary).font('Helvetica').text(currency(data.subtotalCents || data.totalCents || data.estimateCents || 0), 450, sy, { width: 80, align: 'right' });
      
      sy += 20;
      doc.fill(textSecondary).font('Helvetica-Bold').text('Desconto:', 310, sy);
      doc.fill(successColor).font('Helvetica').text(`- ${currency(data.discountCents || 0)}`, 450, sy, { width: 80, align: 'right' });
      
      sy += 20;
      doc.moveTo(310, sy).lineTo(530, sy).stroke(borderColor);
      
      sy += 10;
      doc.roundedRect(310, sy, 220, 30, 4).fill('#D1FAE5');
      doc.fill(brandPrimary).font('Helvetica-Bold').fontSize(10).text('TOTAL FINAL:', 320, sy + 10);
      doc.fill(textPrimary).font('Helvetica-Bold').fontSize(14).text(currency(data.totalCents !== undefined ? data.totalCents : data.estimateCents || 0), 410, sy + 7, { width: 110, align: 'right' });
      
      doc.y = summaryY + 160;

      // --- Payments / Installments ---
      if (!isQuote && data.paidCents !== undefined) {
        if (doc.y + 80 > 750) { doc.addPage(); doc.y = 50; }
        
        doc.fill(textSecondary).fontSize(10).font('Helvetica-Bold').text('Total Pago:', 310, doc.y - 10);
        doc.fill(textPrimary).font('Helvetica').text(currency(data.paidCents), 450, doc.y - 10, { width: 80, align: 'right' });
        
        doc.fill(textSecondary).font('Helvetica-Bold').text('Saldo Devedor:', 310, doc.y + 10);
        doc.fill(successColor).font('Helvetica-Bold').text(currency(data.balanceCents || 0), 450, doc.y + 10, { width: 80, align: 'right' });

        if (data.installments && data.installments.length > 0) {
          doc.y += 30;
          doc.fill(textSecondary).font('Helvetica-Bold').text('Parcelas:', 50, doc.y);
          doc.y += 15;
          data.installments.forEach((inst: any, idx: number) => {
            if (doc.y + 20 > 780) { doc.addPage(); doc.y = 50; }
            const statusStr = inst.status === 'PAID' ? '(Pago)' : '(Pendente)';
            doc.fill(textPrimary).font('Helvetica').text(`${idx + 1}ª parcela - ${dateStr(inst.dueDate)} - ${currency(inst.amountCents)} ${statusStr}`, 65, doc.y);
            doc.y += 15;
          });
        }
      }

      // --- Footer / Signature ---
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
          if (doc.y + 150 > 750) { doc.addPage(); doc.y = 50; }
          
          doc.moveDown(2);
          doc.image(png, 50, doc.y, { fit: [150, 40] });
          
          doc.fill(textSecondary).fontSize(10).font('Helvetica').text('Obrigado por confiar na Ótica SOS Ribeiro!', 50, doc.y + 50);
          
          doc.moveTo(350, doc.y + 60).lineTo(545, doc.y + 60).stroke(borderColor);
          doc.fill(textSecondary).fontSize(9).text('Assinatura do cliente', 350, doc.y + 65, { width: 195, align: 'center' });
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
