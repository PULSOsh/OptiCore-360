import type { Request, Response } from 'express';
import { RepairDomainError, type RepairStatus } from './repair.types';
import { approveRepairOrder, createRepairOrder, getRepairOrder, listRepairOrders, listUnifiedOS, transitionRepairOrder, updateRepairOrder } from './repair.service';
function id(req: Request) { return Array.isArray(req.params.id) ? req.params.id[0] : req.params.id; }
function actor(req: Request) { return typeof req.body.actorName === 'string' ? req.body.actorName : undefined; }
export async function listHandler(_req: Request, res: Response) { res.json(await listRepairOrders()); }
export async function unifiedHandler(req: Request, res: Response) { res.json(await listUnifiedOS(typeof req.query.search === 'string' ? req.query.search : undefined)); }
export async function getHandler(req: Request, res: Response) { res.json(await getRepairOrder(id(req)!)); }
export async function createHandler(req: Request, res: Response) { res.status(201).json(await createRepairOrder(req.body, actor(req))); }
export async function updateHandler(req: Request, res: Response) { res.json(await updateRepairOrder(id(req)!, req.body)); }
export async function approveHandler(req: Request, res: Response) { res.json(await approveRepairOrder(id(req)!, Number(req.body.approvedCents), Boolean(req.body.quoteWaived), req.body.notes, actor(req))); }
export async function transitionHandler(req: Request, res: Response) { res.json(await transitionRepairOrder(id(req)!, req.body.status as RepairStatus, req.body.reason, actor(req), req.auth!.storeId, req.auth?.id)); }
export function repairErrorHandler(error: unknown, _req: Request, res: Response, next: (error: unknown) => void) { if (error instanceof RepairDomainError) { res.status(error.status).json({ code: error.code, message: error.message }); return; } next(error); }