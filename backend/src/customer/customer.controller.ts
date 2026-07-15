import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

import { prisma } from '../prisma';
import { parseCustomerInput } from './customer.validation';
import {
  archiveCustomerRecord,
  createCustomerRecord,
  CustomerConflictError,
  CustomerNotFoundError,
  findCustomerByPhone,
  getCustomerDossier,
  listCustomers,
  updateCustomerRecord,
} from './customer.service';

function requestParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function sendError(response: Response, status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
  response.status(status).json({ code, message, ...(fieldErrors ? { fieldErrors } : {}) });
}

function handleCustomerError(response: Response, error: unknown) {
  if (error instanceof CustomerConflictError) {
    response.status(409).json({
      code: 'PHONE_ALREADY_EXISTS',
      message: error.message,
      existingCustomer: { id: error.customerId, name: error.customerName },
    });
    return;
  }
  if (error instanceof CustomerNotFoundError) {
    sendError(response, 404, 'CUSTOMER_NOT_FOUND', error.message);
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    sendError(response, 409, 'PHONE_ALREADY_EXISTS', 'WhatsApp já cadastrado.');
    return;
  }
  console.error(error);
  sendError(response, 500, 'CUSTOMER_ERROR', 'Não foi possível concluir a operação.');
}

export async function getCustomers(request: Request, response: Response) {
  try {
    const page = parseInt(typeof request.query.page === 'string' ? request.query.page : '1', 10);
    const limit = parseInt(typeof request.query.limit === 'string' ? request.query.limit : '20', 10);
    const search = typeof request.query.search === 'string' ? request.query.search : undefined;

    response.json(await listCustomers(prisma, page, limit, search));
  } catch (error) {
    handleCustomerError(response, error);
  }
}

export async function getCustomer(request: Request, response: Response) {
  try {
    response.json(await getCustomerDossier(prisma, requestParam(request.params.id)));
  } catch (error) {
    handleCustomerError(response, error);
  }
}

export async function phoneAvailability(request: Request, response: Response) {
  const phone = typeof request.query.phone === 'string' ? request.query.phone : '';
  const customer = await findCustomerByPhone(prisma, phone);
  response.json({
    available: !customer,
    ...(customer ? { existingCustomer: { id: customer.id, name: customer.name } } : {}),
  });
}

export async function createCustomer(request: Request, response: Response) {
  const parsed = parseCustomerInput(request.body);
  if (!parsed.value) {
    sendError(response, 400, 'VALIDATION_ERROR', 'Revise os campos informados.', parsed.fieldErrors);
    return;
  }
  try {
    const customer = await createCustomerRecord(prisma, parsed.value);
    response.status(201).json({ customer, dossierUrl: `/crm/${customer.id}` });
  } catch (error) {
    handleCustomerError(response, error);
  }
}

export async function updateCustomer(request: Request, response: Response) {
  const parsed = parseCustomerInput(request.body);
  if (!parsed.value) {
    sendError(response, 400, 'VALIDATION_ERROR', 'Revise os campos informados.', parsed.fieldErrors);
    return;
  }
  try {
    response.json(await updateCustomerRecord(prisma, requestParam(request.params.id), parsed.value));
  } catch (error) {
    handleCustomerError(response, error);
  }
}


export async function deleteCustomer(request: Request, response: Response) {
  try {
    await archiveCustomerRecord(prisma, requestParam(request.params.id));
    response.status(204).send();
  } catch (error) {
    handleCustomerError(response, error);
  }
}