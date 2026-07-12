import type { Request, Response } from 'express';

import { prisma } from '../prisma';
import { createTimelineEvent } from '../timeline/timeline.service';

function requestParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export async function getOrders(_request: Request, response: Response) {
  try {
    response.json(await prisma.order.findMany({ include: { customer: true }, orderBy: { date: 'desc' } }));
  } catch {
    response.status(500).json({ error: 'Erro ao buscar OS' });
  }
}

export async function createOrder(request: Request, response: Response) {
  const { osNumber, customerId, product, value, status } = request.body;
  const numericValue = Number(value);
  if (!osNumber || !customerId || !product || !Number.isFinite(numericValue)) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Revise os dados da OS.' });
    return;
  }
  try {
    const order = await prisma.$transaction(async (transaction) => {
      const created = await transaction.order.create({
        data: { osNumber, customerId, product, value: numericValue, status: status || 'Pendente' },
      });
      await createTimelineEvent(transaction, {
        customerId,
        type: 'order',
        title: `OS ${created.osNumber}`,
        summary: created.product,
        status: created.status,
        sourceType: 'Order',
        sourceId: created.id,
        occurredAt: created.date,
      });
      return created;
    });
    response.status(201).json(order);
  } catch {
    response.status(500).json({ error: 'Erro ao criar OS' });
  }
}

export async function updateOrder(request: Request, response: Response) {
  const id = requestParam(request.params.id);
  const status = typeof request.body.status === 'string' ? request.body.status : '';
  if (!status) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Informe o status.' });
    return;
  }
  try {
    const order = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.order.update({ where: { id }, data: { status } });
      await createTimelineEvent(transaction, {
        customerId: updated.customerId,
        type: 'order_status',
        title: `OS ${updated.osNumber} atualizada`,
        summary: `Novo status: ${updated.status}.`,
        status: updated.status,
        sourceType: 'Order',
        sourceId: updated.id,
        occurredAt: new Date(),
      });
      return updated;
    });
    response.json(order);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Erro ao atualizar OS' });
  }
}