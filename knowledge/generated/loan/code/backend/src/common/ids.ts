/**
 * Implements: TC-08, LON-F22, BRL-51
 * Default random generators (DEC-013). Tests inject deterministic ones through container.ts.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Generators } from './types';

export const defaultGenerators: Generators = {
  token: () => randomBytes(32).toString('hex'),
  uuid: () => randomUUID(),
};

/** SHA-256 hex digest - the only form in which the offer token is stored (DEC-014). */
export function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
