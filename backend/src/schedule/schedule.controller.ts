import type { NextFunction, Request, Response } from 'express';

import { ScheduleDomainError } from './schedule.types';
import { parseAppointmentInput } from './schedule.validation';
import {
  changeAppointmentStatus,
  createAppointment,
  createLocation,
  createProfessional,
  getAppointment,
  listAppointments,
  listConsultants,
  listLocations,
  listProfessionals,
  updateAppointment,
  updateProfessional,
  deleteProfessional,
} from './schedule.service';

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

export function scheduleErrorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  if (error instanceof ScheduleDomainError) {
    response.status(error.statusCode).json({
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return;
  }
  next(error);
}

export async function listAppointmentsHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(
      await listAppointments({
        from: typeof request.query.from === 'string' ? request.query.from : undefined,
        to: typeof request.query.to === 'string' ? request.query.to : undefined,
        professionalId:
          typeof request.query.professionalId === 'string'
            ? request.query.professionalId
            : undefined,
        consultantId:
          typeof request.query.consultantId === 'string'
            ? request.query.consultantId
            : undefined,
        origin: typeof request.query.origin === 'string' ? request.query.origin : undefined,
        type: typeof request.query.type === 'string' ? request.query.type : undefined,
        status: typeof request.query.status === 'string' ? request.query.status : undefined,
      }),
    );
  } catch (error) {
    next(error);
  }
}

export async function getAppointmentHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(await getAppointment(param(request.params.id)));
  } catch (error) {
    next(error);
  }
}

export async function createAppointmentHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.status(201).json(await createAppointment(parseAppointmentInput(request.body)));
  } catch (error) {
    next(error);
  }
}

export async function updateAppointmentHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(
      await updateAppointment(param(request.params.id), parseAppointmentInput(request.body)),
    );
  } catch (error) {
    next(error);
  }
}

export async function updateAppointmentStatusHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(
      await changeAppointmentStatus(
        param(request.params.id),
        typeof request.body.status === 'string' ? request.body.status : '',
        typeof request.body.resultNotes === 'string' ? request.body.resultNotes : undefined,
        typeof request.body.prescriptionReceived === 'boolean'
          ? request.body.prescriptionReceived
          : undefined,
      ),
    );
  } catch (error) {
    next(error);
  }
}

export async function listConsultantsHandler(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(await listConsultants());
  } catch (error) {
    next(error);
  }
}
export async function listProfessionalsHandler(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(await listProfessionals());
  } catch (error) {
    next(error);
  }
}

export async function createProfessionalHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.status(201).json(await createProfessional(request.body));
  } catch (error) {
    next(error);
  }
}

export async function listLocationsHandler(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.json(await listLocations());
  } catch (error) {
    next(error);
  }
}

export async function createLocationHandler(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    response.status(201).json(await createLocation(request.body));
  } catch (error) {
    next(error);
  }
}

export async function updateProfessionalHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, origin, specialty, registration, phone, email, clinicName, address, active } = req.body;
    const professional = await updateProfessional(id as string, { name, origin, specialty, registration, phone, email, clinicName, address, active });
    res.json(professional);
  } catch (error) {
    next(error);
  }
}

export async function deleteProfessionalHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    await deleteProfessional(id as string);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}
