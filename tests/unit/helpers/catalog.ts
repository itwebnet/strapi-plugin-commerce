import assert from 'node:assert/strict';
import type { CatalogErrorItem } from '../../../server/src/services/errors';

export function hasReason(errors: CatalogErrorItem[], reason: string): boolean {
  return errors.some((error) => error.reason === reason);
}

export function assertNoErrors(errors: CatalogErrorItem[]): void {
  assert.deepEqual(errors, []);
}
