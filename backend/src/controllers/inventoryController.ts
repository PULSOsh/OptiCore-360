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
      data: { code, name, category, brand, stock, minStock, price },
    });
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar item no inventário' });
  }
};
