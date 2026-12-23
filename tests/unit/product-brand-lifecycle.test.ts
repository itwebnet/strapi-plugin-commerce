import assert from 'node:assert/strict';
import test from 'node:test';
import {
  brandDraftAnchorForDiscard,
  brandSnapshotForPublish,
  discardCallerBrandSnapshot,
  productBrandDocumentId,
  restoreDraftBrand,
  stampDraftBrand,
  validateBrandAssignment,
} from '../../server/src/services/product-service';

test('complete native draft relation supplies the logical Product brand identity', () => {
  assert.equal(productBrandDocumentId({ documentId: 'brand-a' }), 'brand-a');
  assert.equal(productBrandDocumentId(null), null);
  assert.equal(productBrandDocumentId({ id: 8 }), undefined);
});

test('caller cannot choose the private Product brand snapshot', () => {
  const data: Record<string, unknown> = { name: 'Product', brandDocumentId: 'forged' };
  discardCallerBrandSnapshot(data);
  assert.deepEqual(data, { name: 'Product' });
});

test('publish copies only a valid logical snapshot and discard needs an existing draft anchor', () => {
  assert.equal(brandSnapshotForPublish('brand-a'), 'brand-a');
  assert.equal(brandSnapshotForPublish(null), null);
  assert.throws(() => brandSnapshotForPublish(42));
  assert.equal(brandDraftAnchorForDiscard('brand-a', 'brand-a'), 'brand-a');
  assert.equal(brandDraftAnchorForDiscard(undefined, 'brand-a'), undefined);
});

test('unpublished Detach brands reject Product assignment while Keep and Hide permit it', () => {
  assert.equal(validateBrandAssignment({ documentId: 'brand-a', publishedAt: null, unpublishBehavior: 'keep-products-visible' }).length, 0);
  assert.equal(validateBrandAssignment({ documentId: 'brand-a', publishedAt: null, unpublishBehavior: 'hide-products' }).length, 0);
  assert.equal(validateBrandAssignment({ documentId: 'brand-a', publishedAt: null, unpublishBehavior: 'detach-products' })[0]?.reason, 'RELATIONSHIP_CONFLICT');
});

test('create/update/clone snapshot stamping follows the persisted draft relation and preserves Product content', async () => {
  const row: any = { id: 8, documentId: 'product-a', name: 'Preserved', brand: { id: 9, documentId: 'brand-a' }, brandDocumentId: null };
  const fake: any = {
    db: { metadata: { get: () => ({ attributes: { brandDocumentId: { columnName: 'brand_document_id' } } }) },
      queryBuilder: () => ({ update: (data: any) => ({ where: ({ id }: any) => ({ execute: async () => Object.assign(row, data) }) }) }) },
    documents: (uid: string) => ({ findOne: async () => uid === 'plugin::commerce.product' ? row : undefined }),
  };
  assert.equal(await stampDraftBrand(fake, 'product-a'), 'brand-a');
  assert.equal(row.brandDocumentId, 'brand-a');
  assert.equal(row.name, 'Preserved');
});

test('discard restoration resolves the retained Brand draft anchor and rejects a missing anchor', async () => {
  const row: any = { id: 8, documentId: 'product-a', name: 'Preserved', brand: null, brandDocumentId: null };
  const fake: any = {
    db: { metadata: { get: () => ({ attributes: { brandDocumentId: { columnName: 'brand_document_id' } } }) },
      transaction: async () => ({ get: () => ({}) }),
      entityManager: { updateRelations: async (_uid: string, _id: number, data: any) => {
        row.brand = data.brand.set.length ? { documentId: 'brand-a' } : null;
      } },
      queryBuilder: () => ({ update: (data: any) => ({ where: () => ({ execute: async () => Object.assign(row, data) }) }) }) },
    documents: (uid: string) => ({ findOne: async (params: any) => uid === 'plugin::commerce.product' ? row
      : uid === 'plugin::commerce.brand' && params.documentId === 'brand-a' ? { id: 9, documentId: 'brand-a' } : undefined }),
  };
  assert.equal(await restoreDraftBrand(fake, 'product-a', 'brand-a'), 'brand-a');
  assert.equal(row.brandDocumentId, 'brand-a');
  assert.equal(row.name, 'Preserved');
  await assert.rejects(restoreDraftBrand(fake, 'product-a', 'missing-brand'), /lost its retained draft anchor/);
});
