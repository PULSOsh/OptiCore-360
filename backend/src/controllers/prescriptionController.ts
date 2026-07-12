import type { Request, Response } from 'express';

import { prisma } from '../prisma';
import { parseOpticalBatch } from '../customer/customer.validation';
import { createTimelineEvent } from '../timeline/timeline.service';

export async function getPrescriptions(request: Request, response: Response) {
  try {
    const customerId = typeof request.query.customerId === 'string' ? request.query.customerId : undefined;
    response.json(await prisma.prescription.findMany({
      where: customerId ? { customerId } : {},
      orderBy: { date: 'desc' },
    }));
  } catch {
    response.status(500).json({ error: 'Erro ao buscar receitas' });
  }
}

export async function createPrescription(request: Request, response: Response) {
  const customerId = typeof request.body.customerId === 'string' ? request.body.customerId : '';
  const parsed = parseOpticalBatch({
    idempotencyKey: `legacy-${Date.now()}`,
    profile: {},
    prescription: request.body,
  });
  if (!customerId || !parsed.value?.prescription) {
    response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Receita incompleta ou inválida.',
      fieldErrors: parsed.fieldErrors,
    });
    return;
  }
  try {
    const prescription = await prisma.$transaction(async (transaction) => {
      const created = await transaction.prescription.create({
        data: {
          customerId,
          doctor: parsed.value!.prescription!.doctor,
          expired: Boolean(request.body.expired),
          ...(parsed.value!.prescription!.validUntil ? { validUntil: parsed.value!.prescription!.validUntil } : {}),
          odSpherical: parsed.value!.prescription!.odSpherical,
          odCylindrical: parsed.value!.prescription!.odCylindrical,
          odAxis: parsed.value!.prescription!.odAxis,
          odAddition: parsed.value!.prescription!.odAddition,
          oeSpherical: parsed.value!.prescription!.oeSpherical,
          oeCylindrical: parsed.value!.prescription!.oeCylindrical,
          oeAxis: parsed.value!.prescription!.oeAxis,
          oeAddition: parsed.value!.prescription!.oeAddition,
        },
      });
      await createTimelineEvent(transaction, {
        customerId,
        type: 'prescription',
        title: 'Nova receita',
        summary: `Receita registrada por ${created.doctor}.`,
        sourceType: 'Prescription',
        sourceId: created.id,
        occurredAt: created.date,
      });
      return created;
    });
    response.status(201).json(prescription);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Erro ao criar receita' });
  }
}