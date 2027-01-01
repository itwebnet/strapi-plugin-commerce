import test from 'node:test';
import assert from 'node:assert/strict';
import { readPublicCatalog } from '../../server/src/services/public-catalog';
import { UIDS } from '../../server/src/uids';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';
import catalogController from '../../server/src/controllers/catalog';

test('published collection list includes empty duplicate-name entries and sorts by stable identity', async () => {
  const rows = [
    { documentId: 'c-b', name: 'Same', slug: 'same-b', publishedAt: 'now' },
    { documentId: 'draft', name: 'Hidden', publishedAt: null },
    { documentId: 'c-a', name: 'Same', slug: 'same-a', publishedAt: 'now' },
  ];
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = { db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async () => { assert.equal(uid, UIDS.collection); return rows; } }),
    contentTypes: { [UIDS.collection]: UIDS.collection }, contentAPI: { sanitize: { output: async (row: any) => row } } };
  const page = await readPublicCatalog(strapi, 'collections', { limit: 1, offset: 0 });
  assert.deepEqual(page.data, [{ documentId: 'c-a', name: 'Same', slug: 'same-a' }]);
  assert.equal(page.meta.hasMore, true);
});

test('public collection detail uses published snapshot membership, publication gate, and Product DTO allowlist', async () => {
  const category = { ...apparelCategory, id: 1, publishedAt: 'now' };
  const collection = { id: 2, documentId: 'collection-a', name: 'Seasonal', slug: 'seasonal', publishedAt: 'now' };
  const product: any = { ...apparelProduct, id: 3, publishedAt: 'now', category,
    collectionMembershipIds: ['collection-a', 'secret-id'], variants: undefined };
  const variant = { ...apparelVariant, id: 4, publishedAt: 'now', product };
  const rows: Record<string, any[]> = {
    [UIDS.brand]: [],
    [UIDS.definition]: definitions.map((d) => ({ ...d, category: { documentId: d.categoryId } })),
    [UIDS.category]: [category], [UIDS.collection]: [collection], [UIDS.product]: [product], [UIDS.variant]: [variant],
  };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async () => rows[uid] }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])),
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  const result = await readPublicCatalog(strapi, 'collection', { documentId: 'collection-a', limit: 1 });
  assert.equal(result.data.documentId, 'collection-a');
  assert.equal(result.data.products[0].documentId, apparelProduct.documentId);
  assert.deepEqual(result.data.products[0].media, []);
  assert.deepEqual(result.data.products[0].category.media, []);
  assert.deepEqual(result.data.products[0].variants[0].media, []);
  assert.equal(result.meta.hasMore, false);
  assert.equal(JSON.stringify(result).includes('collectionMembershipIds'), false);
  assert.equal(JSON.stringify(result).includes('secret-id'), false);
  product.collectionMembershipIds = [];
  product.collections = [collection];
  const empty = await readPublicCatalog(strapi, 'collection', { documentId: 'collection-a' });
  assert.deepEqual(empty.data.products, [], 'draft/native relation must not replace published snapshot membership');
  assert.equal(await readPublicCatalog(strapi, 'collection', { documentId: 'unknown' }), undefined);
  rows[UIDS.collection] = [{ ...collection, publishedAt: null }];
  assert.equal(await readPublicCatalog(strapi, 'collection', { documentId: 'collection-a' }), undefined);
});

test('collection reader filters by published membership before pagination and sorts by stable product identity', async () => {
  const category = { ...apparelCategory, id: 1, publishedAt: 'now' };
  const collection = { id: 2, documentId: 'collection-a', name: 'Seasonal', slug: 'seasonal', publishedAt: 'now' };
  const products = ['product-c', 'product-a', 'product-b'].map((documentId, index) => ({ ...apparelProduct, id: 10 + index,
    documentId, publishedAt: 'now', category, collectionMembershipIds: documentId === 'product-b' ? ['other'] : ['collection-a'] }));
  const variants = products.map((product, index) => ({ ...apparelVariant, id: 30 + index, documentId: `variant-${index}`, publishedAt: 'now', product }));
  const rows: Record<string, any[]> = {
    [UIDS.brand]: [],
    [UIDS.definition]: definitions.map((d) => ({ ...d, category: { documentId: d.categoryId } })),
    [UIDS.category]: [category], [UIDS.collection]: [collection], [UIDS.product]: products, [UIDS.variant]: variants,
  };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = { db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async () => rows[uid] }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])), contentAPI: { sanitize: { output: async (row: any) => row } } };
  const page = await readPublicCatalog(strapi, 'collection', { documentId: 'collection-a', limit: 1, offset: 1 });
  assert.deepEqual(page.data.products.map((product: any) => product.documentId), ['product-c']);
  assert.equal(page.meta.hasMore, false);
});

test('collection detail pages eligible memberships after scanning beyond one native Product page', async () => {
  const category = { ...apparelCategory, id: 1, publishedAt: 'now' };
  const collection = { id: 2, documentId: 'collection-a', name: 'Seasonal', slug: 'seasonal', publishedAt: 'now' };
  const products = Array.from({ length: 205 }, (_, index) => ({ ...apparelProduct, id: 100 + index,
    documentId: `product-${String(index).padStart(3, '0')}`, publishedAt: 'now', category,
    collectionMembershipIds: ['collection-a'], variants: undefined }));
  const variants = products.map((product, index) => ({ ...apparelVariant, id: 1000 + index,
    documentId: `variant-${String(index).padStart(3, '0')}`, publishedAt: 'now', product }));
  const rows: Record<string, any[]> = {
    [UIDS.brand]: [],
    [UIDS.definition]: definitions.map((d) => ({ ...d, category: { documentId: d.categoryId } })),
    [UIDS.category]: [category], [UIDS.collection]: [collection], [UIDS.product]: products, [UIDS.variant]: variants,
  };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = { db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async (params: any) => {
      assert.equal(params.limit, undefined);
      assert.equal(params.pageSize, undefined);
      return rows[uid];
    } }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])), contentAPI: { sanitize: { output: async (row: any) => row } } };
  const page = await readPublicCatalog(strapi, 'collection', { documentId: 'collection-a', limit: 1, offset: 204 });
  assert.deepEqual(page.data.products.map((product: any) => product.documentId), ['product-204']);
  assert.equal(page.meta.hasMore, false);
});

test('collection controller rejects strict query errors and returns generic unavailable responses on read-lock failure', async () => {
  const controller = catalogController({ strapi: { db: { inTransaction: () => { throw new Error('private database text'); } } } });
  const invalid: any = { query: { limit: ['1', '2'] }, params: { documentId: 'c' } };
  await controller.getCollection(invalid);
  assert.equal(invalid.status, 400);
  const failed: any = { query: {}, params: { documentId: 'c' } };
  await controller.getCollection(failed);
  assert.equal(failed.status, 503);
  assert.equal(failed.body.error.message, 'Catalog is unavailable.');
});
