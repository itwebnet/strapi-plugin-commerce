import test from 'node:test';
import assert from 'node:assert/strict';
import { relationDocumentId, verifiedCategoryScope } from '../../admin/src/utils/attribute-editor';

test('scope requires positive readable identity and matching category', () => {
  assert.equal(relationDocumentId({ id: 8 }), undefined);
  assert.equal(verifiedCategoryScope('product', 'cat-a', 'prod-a', undefined), undefined);
  assert.equal(verifiedCategoryScope('product', 'cat-a', 'prod-a', { documentId: 'other', categoryId: 'cat-a' }), undefined);
  assert.deepEqual(verifiedCategoryScope('product', 'cat-a', 'prod-a', { documentId: 'prod-a', categoryId: 'cat-a' }), { level: 'product', categoryId: 'cat-a' });
  assert.equal(verifiedCategoryScope('variant', 'cat-a', 'prod-a', { documentId: 'prod-a', categoryId: 'cat-b' }), undefined);
});

test('category scope is direct and parentless non-category scopes fail closed', () => {
  assert.deepEqual(verifiedCategoryScope('category', undefined, 'cat-a', undefined), { level: 'category', categoryId: 'cat-a' });
  assert.equal(verifiedCategoryScope('variant', undefined, 'prod-a', { documentId: 'prod-a' }), undefined);
});
