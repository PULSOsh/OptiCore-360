import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';
import PDFDocument from 'pdfkit';
import { prisma } from '../prisma';

const connection = new IORedis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
});

export const pdfQueue = new Queue('pdf-generation', {
  connection: connection as any
});

// Configuração do Worker
export function startPdfWorker() {
  const worker = new Worker('pdf-generation', async (job: Job) => {
    if (job.name === 'inventory-report') {
      console.log(`[Worker] Iniciando geração do relatório de estoque para loja ${job.data.storeId}`);
      
      const items = await prisma.inventoryItem.findMany({
        where: { storeId: job.data.storeId },
        orderBy: { name: 'asc' }
      });
      
      const totalItems = items.length;
      const totalStock = items.reduce((acc: number, i: any) => acc + i.stock, 0);
      const totalValue = items.reduce((acc: number, i: any) => acc + (i.stock * i.price), 0);
      const criticalItems = items.filter((i: any) => i.stock <= i.minStock).length;

      return new Promise((resolve, reject) => {
        try {
          const doc = new PDFDocument({ margin: 50, size: 'A4' });
          const buffers: Buffer[] = [];
          
          doc.on('data', buffers.push.bind(buffers));
          doc.on('end', () => {
            const pdfData = Buffer.concat(buffers);
            resolve({ pdfBase64: pdfData.toString('base64') });
          });

          // Header
          doc.fontSize(24).fillColor('#003b3b').text('Relatório Executivo de Estoque', { align: 'center' });
          doc.moveDown();
          
          // Data
          doc.fontSize(10).fillColor('#666666').text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, { align: 'right' });
          doc.moveDown(2);

          // Resumo Financeiro e Operacional
          doc.fontSize(14).fillColor('#000000').text('Resumo da Operação', { underline: true });
          doc.moveDown();
          doc.fontSize(12).fillColor('#333333');
          doc.text(`Total de Produtos Cadastrados: ${totalItems}`);
          doc.text(`Peças Físicas em Estoque: ${totalStock}`);
          doc.text(`Produtos em Estoque Crítico: ${criticalItems}`);
          doc.text(`Valor de Custo Presumido (Base Venda): R$ ${(totalValue / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
          doc.moveDown(2);

          // Tabela (Simulada com colunas formatadas)
          doc.fontSize(14).fillColor('#000000').text('Listagem de Produtos', { underline: true });
          doc.moveDown();
          
          doc.fontSize(10).fillColor('#000000');
          const startY = doc.y;
          doc.text('CÓDIGO', 50, startY);
          doc.text('PRODUTO', 150, startY);
          doc.text('ESTOQUE', 350, startY);
          doc.text('MÍNIMO', 420, startY);
          doc.text('PREÇO (R$)', 480, startY);
          
          doc.moveTo(50, startY + 15).lineTo(550, startY + 15).stroke();
          
          let currentY = startY + 25;
          
          items.forEach((item: any) => {
            if (currentY > 750) {
              doc.addPage();
              currentY = 50;
            }
            doc.fillColor(item.stock <= item.minStock ? '#ff0000' : '#333333');
            doc.text(item.code, 50, currentY);
            doc.text(item.name.substring(0, 30), 150, currentY);
            doc.text(item.stock.toString(), 350, currentY);
            doc.text(item.minStock.toString(), 420, currentY);
            doc.text((item.price / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }), 480, currentY);
            currentY += 20;
          });

          doc.end();
        } catch (error) {
          reject(error);
        }
      });
    }

    return { success: true };
  }, { connection: connection as any });

  worker.on('completed', job => {
    console.log(`[Worker] Job ${job.id} (${job.name}) finalizado com sucesso`);
  });

  worker.on('failed', (job, err) => {
    console.log(`[Worker] Job ${job?.id} falhou com erro: ${err.message}`);
  });
  
  return worker;
}
