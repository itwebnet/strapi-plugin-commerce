import test from 'node:test';
import assert from 'node:assert/strict';
import { validateVariant } from '../../server/src/services/variant-service';
import { definitions } from './fixtures/catalog';

test('complete commercial values and configured variant attributes pass lifecycle validation', () => {
  const errors = validateVariant({ documentId: 'v-1', sku: 'SYN-A', priceAmount: '9007199254740993.01', currency: 'USD', stock: 0, attributes: { size: 'M' } }, [], definitions, 'cat-apparel', true);
  assert.deepEqual(errors, []);
});

test('SKU ownership checks all snapshots by logical document identity', () => {
  const errors = validateVariant({ documentId: 'v-2', sku: 'SYN-A', priceAmount: '1', currency: 'USD', stock: 1, attributes: { size: 'M' } }, [{ documentId: 'v-1', sku: 'SYN-A' }], definitions, 'cat-apparel', false);
  assert.equal(errors.find((error) => error.reason === 'SKU_CONFLICT')?.path, 'sku');
});
