import test from 'node:test';
import assert from 'node:assert/strict';
import { eligibleCategory, eligibleVariant, paginate, projectProduct } from '../../server/src/services/public-catalog';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';

test('eligible public DTOs include only complete published-chain data and omit private fields', () => {
  const dto = projectProduct(apparelProduct, definitions)! as any;
  assert.equal(dto.category.documentId, 'cat-apparel');
  assert.equal(dto.variants[0].price.amount, '49.90');
  assert.equal(dto.variants[0].availability, 'available');
  assert.equal('id' in dto, false);
  assert.equal('publishedAt' in dto, false);
});

test('invalid category or missing complete variant hides the product', () => {
  assert.equal(eligibleCategory({ ...apparelCategory, attributes: {} }, definitions), false);
  assert.equal(projectProduct({ ...apparelProduct, variants: [] }, definitions), undefined);
});

test('zero stock remains visible as unavailable and pagination is performed over supplied eligible items', () => {
  assert.equal(eligibleVariant({ ...apparelVariant, stock: 0, product: apparelProduct }, definitions), true);
  assert.deepEqual(paginate(['a', 'b', 'c'], 1, 1), { data: ['b'], meta: { limit: 1, offset: 1, hasMore: true } });
  assert.equal(paginate(['a'], 25, 5).meta.hasMore, false);
});
