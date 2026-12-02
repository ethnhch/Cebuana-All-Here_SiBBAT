import { createHmac } from 'node:crypto';

/**
 * Strip everything but letters and digits, then uppercase.
 * Must stay identical to `normalize_id()` in the SQL migrations.
 */
export const normalizeId = (raw: string) => raw.replace(/[^a-z0-9]/gi, '').toUpperCase();

/** Keyed hash of a normalized ID. Same input and key always give the same token. */
export function tokenize(raw: string, key: string): string {
  const id = normalizeId(raw);
  if (!id) throw new Error('Receiver ID is empty after normalization');
  return createHmac('sha256', key).update(id).digest('hex');
}
