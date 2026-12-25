import assert from 'node:assert/strict';
import test from 'node:test';
import { registerCatalogMutationBoundary } from '../../server/src/services/catalog-mutation';
import { UIDS } from '../../server/src/uids';

test('create with status published is rejected before the native write or any reservation attempt', async () => {
  let middleware: any;
  let nextCalls = 0;
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (callback: any) => callback({ trx }), savepoint: async (callback: any) => callback() },
    dirs: { app: { root: process.cwd() } },
    documents: Object.assign(() => ({}), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  await assert.rejects(middleware({ uid: UIDS.collection, action: 'create', params: { status: 'published', data: { name: 'Seasonal' } } }, async () => {
    nextCalls += 1;
    return { documentId: 'collection-a' };
  }), (error: any) => {
    assert.equal(error.details?.errors?.[0]?.reason, 'EXPLICIT_PUBLICATION_REQUIRED');
    return true;
  });
  assert.equal(nextCalls, 0);
});

test('Product create with status published keeps explicit publication as the only publication path', async () => {
  let middleware: any;
  let nextCalls = 0;
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (callback: any) => callback({ trx }), savepoint: async (callback: any) => callback() },
    dirs: { app: { root: process.cwd() } },
    documents: Object.assign(() => ({}), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  await assert.rejects(middleware({ uid: UIDS.product, action: 'create', params: { status: 'published', data: { name: 'Synthetic Product' } } }, async () => {
    nextCalls += 1;
    return { documentId: 'product-a' };
  }), (error: any) => {
    assert.equal(error.details?.errors?.[0]?.reason, 'EXPLICIT_PUBLICATION_REQUIRED');
    return true;
  });
  assert.equal(nextCalls, 0);
});
