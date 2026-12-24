import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBrandLifecycle, captureBrandLifecycle } from '../../server/src/services/brand-service';
import { UIDS } from '../../server/src/uids';

function brandState() {
  const rows = new Map<number, any>([
    [1, { id: 1, documentId: 'p-a', publishedAt: null, name: 'Draft product', brandDocumentId: 'brand-a', brand: { documentId: 'brand-a' } }],
    [2, { id: 2, documentId: 'p-a', publishedAt: '2026-01-01', name: 'Published product', brandDocumentId: 'brand-a' }],
    [3, { id: 3, documentId: 'p-b', publishedAt: null, name: 'Other product', brandDocumentId: 'brand-b', brand: { documentId: 'brand-b' } }],
  ]);
  let reads = 0;
  let failAt: number | undefined;
  let corruptAt: number | undefined;
  const strapi: any = {
    db: {
      transaction: async () => ({ get: () => ({}) }),
      entityManager: { updateRelations: async (_uid: string, id: number, data: any) => {
        assert.deepEqual(data, { brand: { set: [] } });
        if (id === failAt) throw new Error('injected relation failure');
        rows.get(id)!.brand = undefined;
        if (id === corruptAt) rows.get(id)!.collections = [{ documentId: 'unexpected' }];
      } },
      metadata: { get: () => ({ attributes: { brandDocumentId: { columnName: 'brand_document_id' } } }) },
      queryBuilder: () => ({ update: (data: any) => ({ where: ({ id }: any) => ({ execute: async () => {
        if (id === failAt) throw new Error('injected snapshot failure');
        Object.assign(rows.get(id)!, data);
      } }) }) }),
    },
    documents: (uid: string) => ({
      findMany: async ({ status, populate }: any) => {
        assert.deepEqual(populate, reads++ < 2
          ? { brand: true, category: true, variants: true, collections: true, media: true }
          : { brand: true });
        return uid === UIDS.product ? [...rows.values()].filter((row) => (row.publishedAt ? 'published' : 'draft') === status).map((row) => ({ ...row })) : [];
      },
      findOne: async ({ documentId, status }: any) => uid === UIDS.product
        ? [...rows.values()].find((row) => row.documentId === documentId && (row.publishedAt ? 'published' : 'draft') === status)
        : undefined,
    }),
  };
  return { strapi, rows, fail: (id: number) => { failAt = id; }, corrupt: (id: number) => { corruptAt = id; } };
}

test('Detach cleanup clears both Product versions and preserves every other stored field', async () => {
  const state = brandState();
  const captured = await captureBrandLifecycle(state.strapi, 'brand-a', 'detach-mode');
  assert.deepEqual(captured.rows.map((row) => row.id), [1, 2]);
  await applyBrandLifecycle(state.strapi, captured);
  assert.equal(state.rows.get(1)?.brandDocumentId, null);
  assert.equal(state.rows.get(2)?.brandDocumentId, null);
  assert.equal(state.rows.get(1)?.name, 'Draft product');
  assert.equal(state.rows.get(2)?.publishedAt, '2026-01-01');
  assert.equal(state.rows.get(3)?.brandDocumentId, 'brand-b');
});

test('physical Brand deletion uses the same targeted cleanup regardless of mode', async () => {
  const state = brandState();
  const captured = await captureBrandLifecycle(state.strapi, 'brand-a', 'delete', 'keep-products-visible');
  await applyBrandLifecycle(state.strapi, captured);
  assert.equal(state.rows.get(1)?.brand, undefined);
  assert.equal(state.rows.get(2)?.brandDocumentId, null);
  assert.equal(state.rows.get(3)?.brandDocumentId, 'brand-b');
});

test('association cleanup propagates the first write failure so the guarded savepoint can roll back all writes', async () => {
  const state = brandState();
  const captured = await captureBrandLifecycle(state.strapi, 'brand-a', 'unpublish', 'detach-products');
  state.fail(2);
  await assert.rejects(applyBrandLifecycle(state.strapi, captured), /injected relation failure/);
});

test('Detach rejects an unrelated Product collection change during native cleanup', async () => {
  const state = brandState();
  state.rows.get(1)!.collections = [{ documentId: 'original' }];
  const captured = await captureBrandLifecycle(state.strapi, 'brand-a', 'detach-mode');
  state.corrupt(1);
  await assert.rejects(applyBrandLifecycle(state.strapi, captured), /changed unrelated Product fields or metadata/);
});
