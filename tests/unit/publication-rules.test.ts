import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProduct } from '../../server/src/services/product-service';
import { definitions } from './fixtures/catalog';

test('product publish requires configured values and at least one complete stored variant', () => {
  const errors = validateProduct({ name: 'Shirt', attributes: { material: 'synthetic_cotton' }, variants: [] }, [], definitions, 'cat-apparel', true);
  assert.ok(errors.some((error) => error.path === 'variants'));
});

test('reparenting a published product is rejected until the product is unpublished', () => {
  const errors = validateProduct({ name: 'Shirt', attributes: { material: 'synthetic_cotton' } }, [{ documentId: 'p-1', published: true, parentId: 'cat-old' }], definitions, 'cat-apparel', false);
  assert.ok(errors.some((error) => error.reason === 'RELATIONSHIP_CONFLICT'));
});
