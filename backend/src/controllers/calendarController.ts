import type { Request, Response } from 'express';

import { prisma } from '../prisma';
import { createTimelineEvent } from '../timeline/timeline.service';

export async function getAppointments(_request: Request, response: Response) {
  try {
    response.json(await prisma.appointment.findMany({ include: { customer: true }, orderBy: { date: 'asc' } }));
  } catch {
    response.status(500).json({ error: 'Erro ao buscar agendamentos' });
  }
}

export async function createAppointment(request: Request, response: Response) {
  const { customerId, title, date, type, status } = request.body;
  const parsedDate = new Date(date);
  if (!customerId || !title || !type || Number.isNaN(parsedDate.getTime())) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Revise os dados do agendamento.' });
    return;
  }
  try {
    const appointment = await prisma.$transaction(async (transaction) => {
      const created = await transaction.appointment.create({
        data: { customerId, title, date: parsedDate, type, status: status || 'Confirmado' },
      });
      await createTimelineEvent(transaction, {
        customerId,
        type: 'appointment',
        title: created.title,
        summary: `Agendamento: ${created.type}.`,
        status: created.status,
        sourceType: 'Appointment',
        sourceId: created.id,
        occurredAt: created.date,
      });
      return created;
    });
    response.status(201).json(appointment);
  } catch {
    response.status(500).json({ error: 'Erro ao criar agendamento' });
  }
}