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
import { registerCatalogMutationBoundary } from '../../server/src/services/catalog-mutation';
import { UIDS } from '../../server/src/uids';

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
  assert.equal(validateBrandAssignment({ documentId: 'brand-a', publishedAt: null, unpublishBehavior: 'invalid' })[0]?.reason, 'RELATIONSHIP_CONFLICT');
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

function productLifecycleState(branded: boolean, published: boolean) {
  const category = { id: 1, documentId: 'category-a', name: 'Category', sortOrder: 0, publishedAt: null };
  const publicCategory = { ...category, id: 2, publishedAt: 'now' };
  const brand = { id: 3, documentId: 'brand-a', name: 'Brand', slug: 'brand', unpublishBehavior: 'keep-products-visible', publishedAt: null };
  const publicBrand = { ...brand, id: 4, publishedAt: 'now' };
  const product = { id: 5, documentId: 'product-a', name: 'Product', category, brand: branded ? brand : null,
    brandDocumentId: branded ? brand.documentId : null, publishedAt: null };
  const publicProduct = { ...product, id: 6, category: publicCategory, brand: branded ? publicBrand : null, publishedAt: 'now' };
  const otherProduct = { ...product, id: 7, documentId: 'product-b' };
  const otherPublicProduct = { ...publicProduct, id: 8, documentId: 'product-b' };
  const variant = { id: 9, documentId: 'variant-a', sku: 'A', priceAmount: '1.00', currency: 'USD', stock: 1, product, publishedAt: null };
  const otherVariant = { ...variant, id: 10, documentId: 'variant-b', sku: 'B', product: otherProduct };
  const rows: Record<string, any[]> = {
    [UIDS.category]: [category, publicCategory],
    [UIDS.brand]: [brand, publicBrand],
    [UIDS.product]: published ? [product, publicProduct, otherProduct, otherPublicProduct] : [product, otherProduct],
    [UIDS.variant]: published ? [variant, otherVariant] : [],
    [UIDS.collection]: [], [UIDS.definition]: [],
  };
  let middleware: any;
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const documents: any = Object.assign((uid: string) => ({
    findMany: async ({ status }: any) => rows[uid].filter((row) => status === undefined || Boolean(row.publishedAt) === (status === 'published')),
    findOne: async ({ documentId, status }: any) => rows[uid].find((row) => row.documentId === documentId &&
      Boolean(row.publishedAt) === (status === 'published')),
  }), { use: (fn: any) => { middleware = fn; } });
  const strapi: any = {
    dirs: { app: { root: process.cwd() } }, documents,
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }),
      query: () => ({ findOne: async () => null }),
      savepoint: async (cb: any) => {
        const before = rows[UIDS.product].slice();
        try { return await cb(); } catch (error) { rows[UIDS.product] = before; throw error; }
      } },
  };
  registerCatalogMutationBoundary(strapi);
  return {
    rows, product, publicProduct, otherProduct, otherPublicProduct,
    setBrandMode: (mode: unknown) =>
      middleware({ uid: UIDS.brand, action: 'update', params: { documentId: brand.documentId, data: { unpublishBehavior: mode } } },
        async () => { throw new Error('Invalid mode reached native update.'); }),
    run: (action: 'unpublish' | 'delete', remove: number[]) =>
      middleware({ uid: UIDS.product, action, params: { documentId: product.documentId } }, async () => {
        rows[UIDS.product] = rows[UIDS.product].filter((row) => !remove.includes(row.id));
        return { documentId: product.documentId };
      }),
  };
}

for (const branded of [false, true]) {
  test(`Product unpublish preserves the draft Brand association (branded=${branded})`, async () => {
    const state = productLifecycleState(branded, true);
    await state.run('unpublish', [state.publicProduct.id]);
    assert.deepEqual(state.rows[UIDS.product], [state.product, state.otherProduct, state.otherPublicProduct]);
  });
  test(`eligible Product delete removes its own Brand anchor (branded=${branded})`, async () => {
    const state = productLifecycleState(branded, false);
    await state.run('delete', [state.product.id]);
    assert.deepEqual(state.rows[UIDS.product], [state.otherProduct]);
  });
}

test('Product unpublish cannot remove an unrelated published Product Brand anchor', async () => {
  const state = productLifecycleState(true, true);
  await assert.rejects(state.run('unpublish', [state.publicProduct.id, state.otherPublicProduct.id]), /A saved catalog record conflicts with this change/);
  assert.deepEqual(state.rows[UIDS.product], [state.product, state.publicProduct, state.otherProduct, state.otherPublicProduct]);
});

test('Product unpublish cannot remove its own draft', async () => {
  const state = productLifecycleState(true, true);
  await assert.rejects(state.run('unpublish', [state.publicProduct.id, state.product.id]), /A saved catalog record conflicts with this change/);
  assert.deepEqual(state.rows[UIDS.product], [state.product, state.publicProduct, state.otherProduct, state.otherPublicProduct]);
});

test('Brand mode cannot be explicitly cleared', async () => {
  const state = productLifecycleState(true, false);
  await assert.rejects(state.setBrandMode(null), /Brand unpublish behavior is invalid/);
});
