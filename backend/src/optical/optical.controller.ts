import { createHash } from 'crypto';
import type { Request, Response } from 'express';

import { prisma } from '../prisma';
import { OPTICAL_REQUEST_STATUS, OCCURRENCE_TYPE } from '../customer/customer.types';
import { isRecord, parseOpticalBatch } from '../customer/customer.validation';
import { createTimelineEvent } from '../timeline/timeline.service';

function requestParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalize(item)]),
  );
}

function hashPayload(value: unknown) {
  return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex');
}

function parseResult(value: string | null) {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveOpticalProfile(request: Request, response: Response) {
  const parsed = parseOpticalBatch(request.body);
  if (!parsed.value) {
    response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Revise o perfil óptico.',
      fieldErrors: parsed.fieldErrors,
    });
    return;
  }

  const customer = await prisma.customer.findUnique({ where: { id: requestParam(request.params.id) } });
  if (!customer) {
    response.status(404).json({ code: 'CUSTOMER_NOT_FOUND', message: 'Cliente não encontrado.' });
    return;
  }

  const payloadHash = hashPayload(parsed.value);
  const existing = await prisma.opticalProfileRequest.findUnique({
    where: { idempotencyKey: parsed.value.idempotencyKey },
  });
  if (existing && existing.payloadHash !== payloadHash) {
    response.status(409).json({ code: 'IDEMPOTENCY_KEY_REUSED', message: 'Chave usada com dados diferentes.' });
    return;
  }
  if (existing?.status === OPTICAL_REQUEST_STATUS.SUCCEEDED) {
    response.json({ ...parseResult(existing.resultJson), requestId: existing.id, replayed: true });
    return;
  }
  if (existing?.status === OPTICAL_REQUEST_STATUS.PROCESSING
    && existing.leaseUntil && existing.leaseUntil > new Date()) {
    response.setHeader('Retry-After', '2');
    response.status(202).json({ requestId: existing.id, status: existing.status });
    return;
  }

  const leaseUntil = new Date(Date.now() + 30_000);
  const requestRecord = existing
    ? await prisma.opticalProfileRequest.update({
      where: { id: existing.id },
      data: { status: OPTICAL_REQUEST_STATUS.PROCESSING, leaseUntil, lastErrorCode: null },
    })
    : await prisma.opticalProfileRequest.create({
      data: {
        idempotencyKey: parsed.value.idempotencyKey,
        customerId: customer.id,
        payloadHash,
        status: OPTICAL_REQUEST_STATUS.PROCESSING,
        leaseUntil,
      },
    });

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const profile = await transaction.opticalProfile.upsert({
        where: { customerId: customer.id },
        create: {
          customerId: customer.id,
          currentLens: parsed.value!.profile.currentLens ?? null,
          preferredLens: parsed.value!.profile.preferredLens ?? null,
          primaryUse: parsed.value!.profile.primaryUse ?? null,
          sensitivity: parsed.value!.profile.sensitivity ?? null,
          adaptation: parsed.value!.profile.adaptation ?? null,
          notes: parsed.value!.profile.notes ?? null,
        },
        update: {
          currentLens: parsed.value!.profile.currentLens ?? null,
          preferredLens: parsed.value!.profile.preferredLens ?? null,
          primaryUse: parsed.value!.profile.primaryUse ?? null,
          sensitivity: parsed.value!.profile.sensitivity ?? null,
          adaptation: parsed.value!.profile.adaptation ?? null,
          notes: parsed.value!.profile.notes ?? null,
        },
      });

      const prescription = parsed.value!.prescription
        ? await transaction.prescription.create({
          data: {
            customerId: customer.id,
            doctor: parsed.value!.prescription.doctor,
            expired: false,
            ...(parsed.value!.prescription.validUntil ? { validUntil: parsed.value!.prescription.validUntil } : {}),
            odSpherical: parsed.value!.prescription.odSpherical,
            odCylindrical: parsed.value!.prescription.odCylindrical,
            odAxis: parsed.value!.prescription.odAxis,
            odAddition: parsed.value!.prescription.odAddition,
            oeSpherical: parsed.value!.prescription.oeSpherical,
            oeCylindrical: parsed.value!.prescription.oeCylindrical,
            oeAxis: parsed.value!.prescription.oeAxis,
            oeAddition: parsed.value!.prescription.oeAddition,
          },
        })
        : null;

      const measurement = parsed.value!.measurement
        ? await transaction.opticalMeasurement.create({
          data: {
            customerId: customer.id,
            reference: parsed.value!.measurement.reference ?? null,
            dnpOd: parsed.value!.measurement.dnpOd ?? null,
            dnpOe: parsed.value!.measurement.dnpOe ?? null,
            dp: parsed.value!.measurement.dp ?? null,
            heightOd: parsed.value!.measurement.heightOd ?? null,
            heightOe: parsed.value!.measurement.heightOe ?? null,
            bridge: parsed.value!.measurement.bridge ?? null,
            vertexDistance: parsed.value!.measurement.vertexDistance ?? null,
            notes: parsed.value!.measurement.notes ?? null,
          },
        })
        : null;

      if (prescription) {
        await createTimelineEvent(transaction, {
          customerId: customer.id,
          type: 'prescription',
          title: 'Nova receita',
          summary: `Receita registrada por ${prescription.doctor}.`,
          sourceType: 'Prescription',
          sourceId: prescription.id,
          occurredAt: prescription.date,
        });
      }
      if (measurement) {
        await createTimelineEvent(transaction, {
          customerId: customer.id,
          type: 'measurement',
          title: 'Nova medição',
          summary: 'Medidas ópticas atualizadas.',
          sourceType: 'OpticalMeasurement',
          sourceId: measurement.id,
          occurredAt: measurement.date,
        });
      }

      const resultPayload = {
        profileId: profile.id,
        ...(prescription ? { prescriptionId: prescription.id } : {}),
        ...(measurement ? { measurementId: measurement.id } : {}),
      };
      await transaction.opticalProfileRequest.update({
        where: { id: requestRecord.id },
        data: {
          status: OPTICAL_REQUEST_STATUS.SUCCEEDED,
          leaseUntil: null,
          resultJson: JSON.stringify(resultPayload),
        },
      });
      return resultPayload;
    });
    response.status(201).json({ ...result, requestId: requestRecord.id, replayed: false });
  } catch (error) {
    console.error(error);
    await prisma.opticalProfileRequest.update({
      where: { id: requestRecord.id },
      data: { status: OPTICAL_REQUEST_STATUS.FAILED, leaseUntil: null, lastErrorCode: 'OPTICAL_SAVE_FAILED' },
    });
    response.status(500).json({ code: 'OPTICAL_SAVE_FAILED', message: 'Cliente salvo, mas o perfil óptico ficou pendente.' });
  }
}

export async function createMeasurement(request: Request, response: Response) {
  if (!isRecord(request.body)) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Medição inválida.' });
    return;
  }
  try {
    const measurement = await prisma.opticalMeasurement.create({
      data: {
        customerId: requestParam(request.params.id),
        reference: typeof request.body.reference === 'string' ? request.body.reference : null,
        dnpOd: typeof request.body.dnpOd === 'number' ? request.body.dnpOd : null,
        dnpOe: typeof request.body.dnpOe === 'number' ? request.body.dnpOe : null,
        dp: typeof request.body.dp === 'number' ? request.body.dp : null,
        heightOd: typeof request.body.heightOd === 'number' ? request.body.heightOd : null,
        heightOe: typeof request.body.heightOe === 'number' ? request.body.heightOe : null,
        notes: typeof request.body.notes === 'string' ? request.body.notes : null,
      },
    });
    response.status(201).json(measurement);
  } catch {
    response.status(500).json({ code: 'MEASUREMENT_ERROR', message: 'Não foi possível salvar a medição.' });
  }
}

export async function createOccurrence(request: Request, response: Response) {
  if (!isRecord(request.body)) {
    response.status(400).json({ code: 'VALIDATION_ERROR', message: 'Ocorrência inválida.' });
    return;
  }
  const type = Object.values(OCCURRENCE_TYPE).includes(String(request.body.type) as (typeof OCCURRENCE_TYPE)[keyof typeof OCCURRENCE_TYPE])
    ? String(request.body.type)
    : OCCURRENCE_TYPE.NOTE;
  try {
    const occurrence = await prisma.$transaction(async (transaction) => {
      const created = await transaction.customerOccurrence.create({
        data: {
          customerId: requestParam(request.params.id),
          type,
          title: typeof request.body.title === 'string' ? request.body.title : 'Ocorrência',
          description: typeof request.body.description === 'string' ? request.body.description : '',
          responsibleName: typeof request.body.responsibleName === 'string' ? request.body.responsibleName : null,
        },
      });
      await createTimelineEvent(transaction, {
        customerId: requestParam(request.params.id),
        type: 'occurrence',
        title: created.title,
        summary: created.description,
        sourceType: 'CustomerOccurrence',
        sourceId: created.id,
        occurredAt: created.date,
      });
      return created;
    });
    response.status(201).json(occurrence);
  } catch {
    response.status(500).json({ code: 'OCCURRENCE_ERROR', message: 'Não foi possível salvar a ocorrência.' });
  }
}

