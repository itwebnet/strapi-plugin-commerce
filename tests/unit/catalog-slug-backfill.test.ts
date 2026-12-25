import assert from 'node:assert/strict';
import test from 'node:test';
import * as reservations from '../../server/src/services/catalog-slug-reservation';
import * as backfill from '../../server/src/services/catalog-slug-backfill';

test('post-schema slug backfill entry point is available for bootstrap', () => {
  assert.equal(typeof (backfill as any).backfillCatalogSlugs, 'function');
});

function makeStrapi(initialRows: Record<string, any[]>, initialReservations: any[] = [], marker = false) {
  const rows = structuredClone(initialRows);
  const savedReservations = structuredClone(initialReservations);
  const state = { marker, generateCalls: [] as any[], updates: [] as any[], transactionCount: 0 };
  const trx: any = (tableName: string) => ({
    where: (where: any) => ({ update: async (data: any) => {
      const all = Object.values(rows).flat();
      const row = all.find((item: any) => item.id === where.id && item.__tableName === tableName);
      if (!row) return 0;
      Object.assign(row, data);
      state.updates.push({ tableName, where, data });
      return 1;
    } }),
  });
  trx.raw = async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined;
  const snapshot = () => ({ rows: structuredClone(rows), reservations: structuredClone(savedReservations), marker: state.marker });
  const restore = (value: any) => {
    for (const key of Object.keys(rows)) delete rows[key];
    Object.assign(rows, value.rows);
    savedReservations.splice(0, savedReservations.length, ...value.reservations);
    state.marker = value.marker;
  };
  const runTransaction = async (callback: any) => {
    const before = snapshot();
    try { return await callback({ trx }); } catch (error) { restore(before); throw error; }
  };
  const strapi: any = {
    db: {
      inTransaction: () => false,
      transaction: runTransaction,
      savepoint: async (callback: any) => runTransaction(async () => callback()),
      metadata: { get: (uid: string) => ({
        tableName: uid.replace('plugin::commerce.', 'commerce_') + 's',
        attributes: { id: { columnName: 'id' }, slug: { columnName: 'slug' }, locale: { columnName: 'locale' } },
      }) },
      query: (uid: string) => {
        if (uid === reservations.SLUG_RESERVATION_UID) return {
          findMany: async () => savedReservations,
          findOne: async ({ where }: any) => savedReservations.find((row) => row.entityType === where.entityType && row.slugKey === where.slugKey),
          create: async ({ data }: any) => {
            if (savedReservations.some((row) => row.entityType === data.entityType && row.slugKey === data.slugKey)) throw new Error('unique index conflict');
            const result = { id: savedReservations.length + 1, ...data };
            savedReservations.push(result);
            return result;
          },
        };
        return { findMany: async () => rows[uid] ?? [] };
      },
    },
    store: (scope: any) => {
      assert.deepEqual(scope, { type: 'plugin', name: 'commerce' });
      return {
        get: async ({ key }: any) => { assert.equal(key, 'catalog-slug-backfill-v1'); return state.marker ? true : null; },
        set: async ({ key, value }: any) => { assert.equal(key, 'catalog-slug-backfill-v1'); state.marker = value; },
      };
    },
    plugin: (name: string) => {
      assert.equal(name, 'content-manager');
      return { service: (service: string) => {
        assert.equal(service, 'uid');
        return { generateUIDField: async (input: any) => {
          state.generateCalls.push(input);
          return input.data.name.normalize('NFKC').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        } };
      } };
    },
  };
  for (const [uid, values] of Object.entries(rows)) {
    const tableName = uid.replace('plugin::commerce.', 'commerce_') + 's';
    for (const row of values) row.__tableName = tableName;
  }
  return { strapi, rows, savedReservations, state };
}

test('backfill updates only missing Category/Collection physical slugs and reserves current published values only', async () => {
  const { strapi, rows, savedReservations, state } = makeStrapi({
    'plugin::commerce.category': [
      { id: 1, documentId: 'cat-a', locale: 'en', name: 'Winter Coat', slug: null, publishedAt: 'now' },
      { id: 2, documentId: 'cat-b', locale: 'en', name: 'Winter Coat', slug: null, publishedAt: null },
    ],
    'plugin::commerce.collection': [
      { id: 3, documentId: 'col-a', locale: 'en', name: 'Outlet', slug: null, publishedAt: 'now' },
    ],
    'plugin::commerce.brand': [
      { id: 4, documentId: 'brand-a', locale: 'en', name: 'Brand', slug: 'Brand-X', publishedAt: 'now' },
      { id: 5, documentId: 'brand-a', locale: 'en', name: 'Brand draft', slug: 'Brand-Draft', publishedAt: null },
    ],
  });
  await (backfill as any).backfillCatalogSlugs(strapi);
  assert.equal(rows['plugin::commerce.category'][0].slug, 'winter-coat');
  assert.equal(rows['plugin::commerce.category'][1].slug, 'winter-coat-1');
  assert.equal(rows['plugin::commerce.collection'][0].slug, 'outlet');
  assert.equal(rows['plugin::commerce.brand'][0].slug, 'Brand-X');
  assert.equal(rows['plugin::commerce.brand'][1].slug, 'Brand-Draft');
  assert.deepEqual(savedReservations.map(({ entityType, slugKey, ownerDocumentId }) => ({ entityType, slugKey, ownerDocumentId })), [
    { entityType: 'category', slugKey: 'winter-coat', ownerDocumentId: 'cat-a' },
    { entityType: 'collection', slugKey: 'outlet', ownerDocumentId: 'col-a' },
    { entityType: 'brand', slugKey: 'brand-x', ownerDocumentId: 'brand-a' },
  ]);
  assert.equal(state.marker, true);
  assert.equal(state.updates.length, 3);
});

test('blank-name drafts remain slugless and same-document draft/published rows may share a generated UID', async () => {
  const { strapi, rows, savedReservations, state } = makeStrapi({
    'plugin::commerce.category': [
      { id: 1, documentId: 'cat-pair', locale: 'en', name: 'Blue Shirt', slug: null, publishedAt: null },
      { id: 2, documentId: 'cat-pair', locale: 'en', name: 'Blue Shirt', slug: null, publishedAt: 'now' },
      { id: 3, documentId: 'nameless', locale: 'en', name: '  ', slug: null, publishedAt: null },
    ],
    'plugin::commerce.collection': [],
    'plugin::commerce.brand': [],
  });
  await (backfill as any).backfillCatalogSlugs(strapi);
  assert.equal(rows['plugin::commerce.category'][0].slug, 'blue-shirt');
  assert.equal(rows['plugin::commerce.category'][1].slug, 'blue-shirt');
  assert.equal(rows['plugin::commerce.category'][2].slug, null);
  assert.equal(state.generateCalls.length, 2);
  assert.deepEqual(savedReservations.map(({ entityType, slugKey, ownerDocumentId }) => ({ entityType, slugKey, ownerDocumentId })), [
    { entityType: 'category', slugKey: 'blue-shirt', ownerDocumentId: 'cat-pair' },
  ]);
});

test('a completed backfill marker makes later bootstraps a no-op', async () => {
  const { strapi, state } = makeStrapi({
    'plugin::commerce.category': [{ id: 1, documentId: 'cat', name: 'Category', slug: null, publishedAt: null }],
    'plugin::commerce.collection': [],
    'plugin::commerce.brand': [],
  }, [], true);
  await (backfill as any).backfillCatalogSlugs(strapi);
  assert.equal(state.updates.length, 0);
  assert.equal(state.generateCalls.length, 0);
});

test('reservation failure rolls back physical slug updates and leaves the completion marker unset', async () => {
  const { strapi, rows, state } = makeStrapi({
    'plugin::commerce.category': [{ id: 1, documentId: 'cat', name: 'Category', slug: null, publishedAt: 'now' }],
    'plugin::commerce.collection': [],
    'plugin::commerce.brand': [],
  });
  const query = strapi.db.query;
  strapi.db.query = (uid: string) => {
    const original = query(uid);
    if (uid !== reservations.SLUG_RESERVATION_UID) return original;
    return { ...original, create: async () => { throw new Error('reservation failure'); } };
  };
  await assert.rejects((backfill as any).backfillCatalogSlugs(strapi), /reservation failure/);
  assert.equal(rows['plugin::commerce.category'][0].slug, null);
  assert.equal(state.marker, false);
});
