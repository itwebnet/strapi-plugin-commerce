import assert from 'node:assert/strict';
import test from 'node:test';
import { findBrandConflict, normalizeBrandValue, validateBrandFields } from '../../server/src/services/catalog-integrity';

test('brand values normalize surrounding whitespace, compatibility forms, and case consistently', () => {
  assert.equal(normalizeBrandValue('  ＳPORT  '), 'sport');
});

test('brand uniqueness checks every version of other logical brands but exempts own versions', () => {
  const rows = [
    { documentId: 'brand-a', value: 'Old name', status: 'published' },
    { documentId: 'brand-a', value: 'New name', status: 'draft' },
    { documentId: 'brand-b', value: 'Reserved', status: 'published' },
    { documentId: 'brand-c', value: 'reserved', status: 'draft' },
  ];
  assert.equal(findBrandConflict({ documentId: 'brand-a', value: 'OLD NAME' }, rows), undefined);
  assert.equal(findBrandConflict({ documentId: 'brand-d', value: ' Reserved ' }, rows)?.documentId, 'brand-b');
});

test('brand name and slug may be incomplete on draft but are required and nonblank for publication', () => {
  assert.deepEqual(validateBrandFields({ name: undefined, slug: '' }, false), []);
  assert.deepEqual(validateBrandFields({ name: ' Label ', slug: 'label' }, true), []);
  assert.deepEqual(validateBrandFields({ name: ' ', slug: undefined }, true).map((error) => error.path), ['name', 'slug']);
});
