import type { RequestHandler } from 'express';

export interface LoginThrottleRecord { count: number; resetAt: number; }
export interface LoginThrottleStore { increment(key: string, now: number, windowMs: number): Promise<LoginThrottleRecord>; }

export class MemoryLoginThrottleStore implements LoginThrottleStore {
  private readonly records = new Map<string, LoginThrottleRecord>();
  public async increment(key: string, now: number, windowMs: number): Promise<LoginThrottleRecord> {
    const current = this.records.get(key);
    const record = current === undefined || current.resetAt <= now ? { count: 1, resetAt: now + windowMs } : { count: current.count + 1, resetAt: current.resetAt };
    this.records.set(key, record);
    return record;
  }
}

export function loginThrottleKey(ip: string, email: string): string { return `${ip}:${email.trim().toLocaleLowerCase('en-US')}`; }

export function createLoginThrottle(store?: LoginThrottleStore): RequestHandler {
  if (process.env.NODE_ENV === 'production' && store === undefined) throw new Error('A shared LOGIN_THROTTLE_STORE must be injected in production.');
  const activeStore = store ?? new MemoryLoginThrottleStore();
  return async (request, response, next) => {
    const email = typeof request.body.email === 'string' ? request.body.email : '';
    const record = await activeStore.increment(loginThrottleKey(request.ip ?? '', email), Date.now(), 15 * 60 * 1000);
    const progressiveLimit = record.count <= 3 ? 8 : record.count <= 6 ? 5 : 1;
    if (record.count <= progressiveLimit) { next(); return; }
    const retryAfterSeconds = Math.max(60 * 2 ** Math.min(record.count - 6, 6), Math.max(1, Math.ceil((record.resetAt - Date.now()) / 1000)));
    response.set('Retry-After', String(retryAfterSeconds));
    response.status(429).json({ message: 'Muitas tentativas. Tente novamente mais tarde.' });
  };
}
