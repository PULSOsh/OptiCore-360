import { randomBytes, createHash } from 'crypto';

export function generateDeviceKey(): string {
  return randomBytes(32).toString('hex');
}

export function hashDeviceKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}
