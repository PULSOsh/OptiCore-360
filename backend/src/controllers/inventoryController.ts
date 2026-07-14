import { Request, Response } from 'express';
import { prisma } from '../prisma';

export const getInventory = async (req: Request, res: Response) => {
  try {
    const items = await prisma.inventoryItem.findMany();
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar inventário' });
  }
};

export const createInventoryItem = async (req: Request, res: Response) => {
  try {
    const { code, name, category, brand, stock, minStock, price } = req.body;
    const item = await prisma.inventoryItem.create({
      data: { code, name, category, brand, stock, minStock, price, storeId: req.auth!.storeId },
    });
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar item no inventário' });
  }
};

export const lookupBarcode = async (req: Request, res: Response) => {
  try {
    const { barcode } = req.params;
    const { lookupByBarcode } = await import('../inventory/inventory.service');
    const result = await lookupByBarcode(barcode as string);
    if (!result) {
      res.status(404).json({ message: 'Código de barras não encontrado.' });
      return;
    }
    if (result.inventoryItem.storeId !== req.auth!.storeId) {
      res.status(403).json({ message: 'Este código pertence a outra loja.' });
      return;
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar código de barras' });
  }
};

export const requestInventoryReport = async (req: Request, res: Response) => {
  try {
    const { pdfQueue } = await import('../queues/pdfQueue');
    const storeId = req.auth!.storeId;
    
    // Add job to BullMQ
    const job = await pdfQueue.add('inventory-report', { storeId });
    res.status(202).json({ jobId: job.id });
  } catch (error) {
    console.error('Erro ao agendar relatório:', error);
    res.status(500).json({ error: 'Erro ao agendar relatório de estoque' });
  }
};

export const checkInventoryReportStatus = async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;
    const { pdfQueue } = await import('../queues/pdfQueue');
    
    const job = await pdfQueue.getJob(jobId as string);
    if (!job) {
      res.status(404).json({ message: 'Relatório não encontrado.' });
      return;
    }

    const isCompleted = await job.isCompleted();
    const isFailed = await job.isFailed();

    if (isCompleted) {
      res.json({ status: 'completed', pdfBase64: job.returnvalue?.pdfBase64 });
    } else if (isFailed) {
      res.json({ status: 'failed', error: job.failedReason });
    } else {
      res.json({ status: 'pending' });
    }
  } catch (error) {
    console.error('Erro ao checar status do relatório:', error);
    res.status(500).json({ error: 'Erro ao checar status do relatório' });
  }
};
