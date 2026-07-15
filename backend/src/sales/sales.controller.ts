import type { NextFunction, Request, Response } from 'express';

import { SalesDomainError } from './sales.types';
import { parseSaleInput } from './sales.validation';
import {
  cancelSale,
  changeSaleStatus,
  confirmQuote,
  createSale,
  deleteSale,
  getSale,
  getSalesCatalog,
  listSales,
  updateQuote,
} from './sales.service';

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

export function salesErrorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  if (error instanceof SalesDomainError) {
    response.status(error.status).json({
      code: error.code,
      message: error.message,
      fieldErrors: error.fieldErrors,
    });
    return;
  }
  next(error);
}

export async function listSalesHandler(request: Request, response: Response, next: NextFunction) {
  try {
    const page = parseInt(typeof request.query.page === 'string' ? request.query.page : '1', 10);
    const limit = parseInt(typeof request.query.limit === 'string' ? request.query.limit : '20', 10);
    const search = typeof request.query.search === 'string' ? request.query.search : undefined;

    response.json(await listSales(page, limit, search));
  } catch (error) {
    next(error);
  }
}

export async function getSaleHandler(request: Request, response: Response, next: NextFunction) {
  try {
    response.json(await getSale(param(request.params.id)));
  } catch (error) {
    next(error);
  }
}

export async function createSaleHandler(request: Request, response: Response, next: NextFunction) {
  try {
    const { input, totals } = parseSaleInput(request.body);
    response.status(201).json(await createSale(input, totals, request.auth?.id || '', request.auth!.storeId));
  } catch (error) {
    next(error);
  }
}

export async function updateQuoteHandler(request: Request, response: Response, next: NextFunction) {
  try {
    const { input, totals } = parseSaleInput(request.body);
    response.json(await updateQuote(param(request.params.id), input, totals, request.auth?.id || ''));
  } catch (error) {
    next(error);
  }
}

export async function confirmQuoteHandler(request: Request, response: Response, next: NextFunction) {
  try {
    const { input, totals } = parseSaleInput(request.body);
    response.json(await confirmQuote(param(request.params.id), input, totals, request.auth?.id || '', request.auth!.storeId));
  } catch (error) {
    next(error);
  }
}

export async function updateSaleStatusHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const status = typeof request.body.status === 'string' ? request.body.status : '';
    response.json(await changeSaleStatus(param(request.params.id), status));
  } catch (error) {
    next(error);
  }
}

export async function cancelSaleHandler(request: Request, response: Response, next: NextFunction) {
  try {
    const reason = typeof request.body.reason === 'string' ? request.body.reason : '';
    response.json(await cancelSale(param(request.params.id), reason, request.body.lost === true, request.auth?.id || ''));
  } catch (error) {
    next(error);
  }
}

export async function catalogHandler(_request: Request, response: Response, next: NextFunction) {
  try {
    response.json(await getSalesCatalog());
  } catch (error) {
    next(error);
  }
}

export async function deleteSaleHandler(request: Request, response: Response, next: NextFunction) {
  try {
    await deleteSale(param(request.params.id));
    response.status(204).send();
  } catch (error) {
    next(error);
  }
}
