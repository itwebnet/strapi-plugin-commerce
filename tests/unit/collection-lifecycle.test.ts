import assert from 'node:assert/strict';
import test from 'node:test';
import { removeDeletedCollectionMembership, restoreDraftMembership, stampDraftMembership } from '../../server/src/services/collection-service';
import { registerCatalogMutationBoundary } from '../../server/src/services/catalog-mutation';
import { withCatalogTransaction } from '../../server/src/services/catalog-transaction';
import { UIDS } from '../../server/src/uids';

function storage(initial: any) {
  const rows = new Map<number, any>([[initial.id, { ...initial }]]);
  return {
    rows,
    db: {
      metadata: { get: () => ({ attributes: { collectionMembershipIds: { columnName: 'collection_membership_ids' } } }) },
      queryBuilder: () => ({ update: (data: any) => ({ where: ({ id }: any) => ({ execute: async () => Object.assign(rows.get(id)!, { collectionMembershipIds: JSON.parse(data.collectionMembershipIds) }) }) }) }),
      transaction: async () => ({ get: () => ({}) }),
      entityManager: { updateRelations: async (_uid: string, id: number, data: any) => { rows.get(id)!.collections = data.collections.set.map((item: any) => ({ documentId: item.id === 8 ? 'a' : 'b' })); } },
    },
    documents: (uid: string) => ({ findOne: async (params: any) => {
      if (uid === UIDS.product && params.status === 'draft') return { ...rows.get(initial.id), id: initial.id, documentId: initial.documentId };
      if (uid === UIDS.collection) return { id: params.documentId === 'a' ? 8 : 9, documentId: params.documentId };
      return [...rows.values()].find((row) => row.documentId === params.documentId);
    } }),
  };
}

test('saved native Product relation is stamped as a complete sorted snapshot', async () => {
  const fake: any = storage({ id: 1, documentId: 'p', collections: [{ documentId: 'b' }, { documentId: 'a' }] });
  assert.deepEqual(await stampDraftMembership(fake, 'p'), ['a', 'b']);
  assert.deepEqual(fake.rows.get(1).collectionMembershipIds, ['a', 'b']);
});

test('missing native collection relation is never silently stamped as an empty membership', async () => {
  const fake: any = storage({ id: 1, documentId: 'p', collectionMembershipIds: ['a'] });
  await assert.rejects(stampDraftMembership(fake, 'p'), /Malformed native collection relation/);
  assert.deepEqual(fake.rows.get(1).collectionMembershipIds, ['a']);
});

test('discard collection anchors are resolved sequentially on the shared transaction connection', async () => {
  const fake: any = storage({ id: 1, documentId: 'p', collections: [] });
  const originalDocuments = fake.documents;
  let active = false;
  fake.documents = (uid: string) => uid === UIDS.collection
    ? { findOne: async ({ documentId }: any) => {
        assert.equal(active, false, 'concurrent collection reads are not allowed');
        active = true;
        await Promise.resolve();
        active = false;
        return { id: documentId === 'a' ? 8 : 9, documentId };
      } }
    : originalDocuments(uid);
  await restoreDraftMembership(fake, 'p', ['a', 'b']);
  assert.deepEqual(fake.rows.get(1).collectionMembershipIds, ['a', 'b']);
});

test('a cloned Product receives only the membership selected by its resulting native draft relation', async () => {
  const fake: any = storage({ id: 9, documentId: 'clone', collections: [{ documentId: 'b' }] });
  assert.deepEqual(await stampDraftMembership(fake, 'clone'), ['b']);
  assert.equal(fake.rows.get(9).publishedAt, undefined);
});

test('discard restoration updates only collections relation and private JSON membership', async () => {
  const fake: any = storage({ id: 1, documentId: 'p', collections: [], name: 'Preserved' });
  await restoreDraftMembership(fake, 'p', ['a', 'b']);
  assert.deepEqual(fake.rows.get(1).collectionMembershipIds, ['a', 'b']);
  assert.equal(fake.rows.get(1).name, 'Preserved');
});

test('collection deletion cleans only its ID from draft and published Product snapshots', async () => {
  const fake: any = storage({ id: 1, documentId: 'p', collectionMembershipIds: ['a', 'b'], publishedAt: null });
  fake.documents = (uid: string) => ({ findOne: async (params: any) => {
    if (uid === UIDS.product) return fake.rows.get(params.status === 'published' ? 2 : 1);
    return undefined;
  } });
  const publishedRow = { id: 2, documentId: 'p', collectionMembershipIds: ['a', 'c'], publishedAt: 'now' };
  fake.rows.set(2, publishedRow);
  const originalDraft = { ...fake.rows.get(1) };
  await removeDeletedCollectionMembership(fake, [[fake.rows.get(1)], [publishedRow]], 'a');
  assert.deepEqual(fake.rows.get(1).collectionMembershipIds, ['b']);
  assert.deepEqual(fake.rows.get(2).collectionMembershipIds, ['c']);
  assert.equal(fake.rows.get(1).name, originalDraft.name);
});

test('native Collection publication reserves its slug atomically and never writes Product snapshots', async () => {
  let published = false;
  let writes = 0;
  let failReservation = false;
  let middleware: any;
  const reservations: any[] = [];
  const collection = { id: 8, documentId: 'collection-a', name: 'Seasonal', slug: 'seasonal', publishedAt: null };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const documents: any = Object.assign((uid: string) => ({
    findMany: async (params: any) => uid === UIDS.collection ? (params.status === 'published' ? (published ? [{ ...collection, publishedAt: 'now' }] : []) : [collection]) : [],
    findOne: async (params: any) => uid === UIDS.collection && (params.status === 'published' ? published : true)
      ? { ...collection, publishedAt: params.status === 'published' ? 'now' : null } : null,
  }), { use: (fn: any) => { middleware = fn; } });
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => {
      const beforePublished = published;
      const beforeReservations = [...reservations];
      try { return await cb(); } catch (error) {
        published = beforePublished;
        reservations.splice(0, reservations.length, ...beforeReservations);
        throw error;
      }
    },
      query: () => ({
        findOne: async ({ where }: any) => reservations.find((row) => row.entityType === where.entityType && row.slugKey === where.slugKey),
        create: async ({ data }: any) => {
          writes += 1;
          if (failReservation) throw new Error('reservation insert failed');
          const row = { ...data }; reservations.push(row); return row;
        },
      }),
      queryBuilder: () => ({ update: () => { writes += 1; return { where: () => ({ execute: async () => undefined }) }; } }) },
    documents,
    dirs: { app: { root: process.cwd() } },
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  collection.slug = '';
  await assert.rejects(middleware({ uid: UIDS.collection, action: 'publish', params: { documentId: 'collection-a' } }, async () => {
    assert.fail('native publication must not run without a slug');
  }), (error: any) => {
    assert.equal(error.details?.errors?.[0]?.reason, 'INCOMPLETE_PUBLICATION');
    return true;
  });
  assert.equal(published, false);
  assert.equal(reservations.length, 0);
  assert.equal(writes, 0);
  collection.slug = 'seasonal';
  await middleware({ uid: UIDS.collection, action: 'publish', params: { documentId: 'collection-a' } }, async () => {
    published = true;
    return { documentId: 'collection-a' };
  });
  assert.equal(published, true);
  assert.equal(writes, 1);
  assert.deepEqual(reservations, [{ entityType: 'collection', slugKey: 'seasonal', ownerDocumentId: 'collection-a' }]);

  published = false;
  collection.slug = 'seasonal-new';
  failReservation = true;
  await assert.rejects(middleware({ uid: UIDS.collection, action: 'publish', params: { documentId: 'collection-a' } }, async () => {
    published = true;
    return { documentId: 'collection-a' };
  }), /reservation insert failed/);
  assert.equal(published, false);
  assert.deepEqual(reservations, [{ entityType: 'collection', slugKey: 'seasonal', ownerDocumentId: 'collection-a' }]);
});

test('membership maintenance rejection propagates through the existing guarded savepoint', async () => {
  let state = 0;
  let savepointCount = 0;
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = { db: {
    inTransaction: () => false,
    transaction: async (callback: any) => callback({ trx }),
    savepoint: async (callback: any) => {
      savepointCount += 1;
      const before = state;
      try { return await callback(); } catch (error) { state = before; throw error; }
    },
  } };
  await assert.rejects(withCatalogTransaction(strapi, 'exclusive', async () => {
    state = 1;
    throw new Error('membership postcondition failed');
  }), /membership postcondition failed/);
  assert.equal(savepointCount, 1);
  assert.equal(state, 0);
});
