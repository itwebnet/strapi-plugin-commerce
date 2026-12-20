import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_LOCK, withCatalogTransaction } from '../../server/src/services/catalog-transaction';

test('advisory lock precedes the savepoint, and explicit guarded queries use its active transactor', async () => {
  const calls: string[] = [];
  const parent: any = { raw: async (sql: string, bindings: unknown[]) => {
    calls.push(sql);
    assert.deepEqual(bindings, [CATALOG_LOCK.namespace, CATALOG_LOCK.resource]);
  } };
  const savepoint: any = { raw: async () => undefined };
  let active = parent;
  const db = {
    inTransaction: () => true,
    transaction: async (callback: any) => callback({ trx: active }),
    savepoint: async (callback: any) => {
      calls.push('savepoint');
      active = savepoint;
      try { return await callback(); } finally { active = parent; }
    },
  };
  await withCatalogTransaction({ db }, 'exclusive', async (trx) => {
    assert.equal(trx, savepoint);
    calls.push('guarded operation');
  });
  assert.deepEqual(calls, ['SELECT pg_advisory_xact_lock(?, ?)', 'savepoint', 'guarded operation']);
});
