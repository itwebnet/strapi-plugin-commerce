import test from 'node:test';
import assert from 'node:assert/strict';
import { placeCategoryAdmin, readCategoryTreeAdmin, assertNativeCategoryPlacementAccess } from '../../server/src/services/category-tree-admin';

type Row = { documentId: string; name: string; parentDocumentId: string | null; sortOrder: number; publishedAt: string | null };

function makeStrapi(input: { deny?: (action: string, row: Row, field?: string) => boolean; failUpdateAt?: number; omitField?: string; denyModel?: boolean } = {}) {
  let rows: Row[] = [
    { documentId: 'a', name: 'A', parentDocumentId: null, sortOrder: 0, publishedAt: 'now' },
    { documentId: 'b', name: 'B', parentDocumentId: null, sortOrder: 1, publishedAt: null },
    { documentId: 'child', name: 'Child', parentDocumentId: 'a', sortOrder: 0, publishedAt: null },
  ];
  let updateCount = 0;
  const snapshot = () => rows.map((row) => ({ ...row }));
  const restore = (saved: Row[]) => { rows = saved; };
  const strapi: any = {
    requestContext: { get: () => ({ state: { userAbility: {} } }) },
    plugin: () => ({ service: () => ({ create: () => ({ can: (action: string, row: Row, field?: string) =>
      row ? !input.deny?.(action, row, field) : !input.denyModel, sanitizeOutput: async (row: Row) => {
        const output: Record<string, unknown> = { ...row };
        if (input.omitField) delete output[input.omitField];
        return output;
      } }) }) }),
    documents: () => ({
      findMany: async ({ status }: { status: string }) => status === 'draft' ? snapshot() : snapshot().filter((row) => row.publishedAt),
      update: async ({ documentId, data }: { documentId: string; data: Partial<Row> }) => {
        updateCount += 1;
        if (input.failUpdateAt === updateCount) throw new Error('simulated native write failure');
        const row = rows.find((item) => item.documentId === documentId)!;
        Object.assign(row, data);
        return { ...row };
      },
    }),
    db: {
      inTransaction: () => false,
      transaction: async (callback: (ctx: any) => Promise<any>) => {
        const saved = snapshot();
        try { return await callback({ trx: { raw: async () => ({ rows: [{ transaction_isolation: 'read committed' }] }) } }); }
        catch (error) { restore(saved); throw error; }
      },
      savepoint: async (callback: () => Promise<any>) => {
        const saved = snapshot();
        try { return await callback(); } catch (error) { restore(saved); throw error; }
      },
    },
  };
  return { strapi, state: () => snapshot() };
}

test('Admin tree read fails closed when any record or required field is hidden', async () => {
  const full = makeStrapi();
  assert.equal((await readCategoryTreeAdmin(full.strapi)).data.length, 2);
  for (const [action, documentId, field] of [
    ['plugin::content-manager.explorer.read', 'child', undefined],
    ['plugin::content-manager.explorer.read', 'a', 'sortOrder'],
  ] as const) {
    const partial = makeStrapi({ deny: (candidateAction, row, candidateField) =>
      candidateAction === action && row.documentId === documentId && candidateField === field });
    await assert.rejects(readCategoryTreeAdmin(partial.strapi), /unavailable/);
  }
});

test('placement rejects partial read, changed-field denial, and stale sibling without writing', async () => {
  const unreadable = makeStrapi({ deny: (_action, row) => row.documentId === 'a' });
  await assert.rejects(placeCategoryAdmin(unreadable.strapi, { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'a' }));
  assert.deepEqual(unreadable.state().map((row) => row.sortOrder), [0, 1, 0]);
  const fieldDenied = makeStrapi({ deny: (action, row, field) => action.endsWith('.update') && row.documentId === 'b' && field === 'sortOrder' });
  await assert.rejects(placeCategoryAdmin(fieldDenied.strapi, { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'a' }));
  assert.deepEqual(fieldDenied.state().map((row) => row.sortOrder), [0, 1, 0]);
  const stale = makeStrapi();
  await assert.rejects(placeCategoryAdmin(stale.strapi, { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'missing' }));
  assert.deepEqual(stale.state().map((row) => row.sortOrder), [0, 1, 0]);
});

test('native write failure rolls every changed sibling rank back atomically', async () => {
  const fixture = makeStrapi({ failUpdateAt: 2 });
  await assert.rejects(placeCategoryAdmin(fixture.strapi,
    { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'a' }));
  assert.deepEqual(fixture.state().map((row) => row.sortOrder), [0, 1, 0]);
});

test('placement returns authorized saved order and rolls back if a record becomes hidden', async () => {
  const full = makeStrapi();
  const result = await placeCategoryAdmin(full.strapi, { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'a' });
  assert.deepEqual(result.data.map((row) => row.documentId), ['b', 'a']);
  const conditional = makeStrapi({ deny: (action, row) => action.endsWith('.read') && row.documentId === 'b' && row.sortOrder === 0 });
  await assert.rejects(placeCategoryAdmin(conditional.strapi, { documentId: 'b', parentDocumentId: null, beforeSiblingDocumentId: 'a' }));
  assert.deepEqual(conditional.state().map((row) => row.sortOrder), [0, 1, 0]);
});

test('native model and output sanitizer are authoritative even if row checks pass', async () => {
  await assert.rejects(readCategoryTreeAdmin(makeStrapi({ denyModel: true }).strapi), /unavailable/);
  await assert.rejects(readCategoryTreeAdmin(makeStrapi({ omitField: 'parentDocumentId' }).strapi), /unavailable/);
});

test('native placement cannot target hidden parent or change an unauthorized rank', async () => {
  const hidden = makeStrapi({ deny: (action, row) => action.endsWith('.read') && row.documentId === 'a' });
  await assert.rejects(assertNativeCategoryPlacementAccess(hidden.strapi, hidden.state(), hidden.state()[1],
    { parentDocumentId: 'a', sortOrder: 1 }, false));
  const restricted = makeStrapi({ deny: (action, row, field) => action.endsWith('.update') && row.documentId === 'b' && field === 'sortOrder' });
  await assert.rejects(assertNativeCategoryPlacementAccess(restricted.strapi, restricted.state(), restricted.state()[1],
    { sortOrder: 2 }, false));
  await assertNativeCategoryPlacementAccess(restricted.strapi, restricted.state(), restricted.state()[1], { name: 'New name' }, false);
});
