import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_LOCK, withCatalogTransaction } from '../../server/src/services/catalog-transaction';
import { validateDefinitionSave } from '../../server/src/services/attribute-definition-service';

test('advisory lock precedes the savepoint, and explicit guarded queries use its active transactor', async () => {
  const calls: string[] = [];
  const parent: any = { raw: async (sql: string, bindings: unknown[]) => {
    calls.push(sql);
    if (sql.includes('pg_advisory')) assert.deepEqual(bindings, [CATALOG_LOCK.namespace, CATALOG_LOCK.resource]);
    return sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined;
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
  assert.deepEqual(calls, ['SHOW transaction_isolation', 'SELECT pg_advisory_xact_lock(?, ?)', 'savepoint', 'guarded operation']);
});

test('a nested transaction with incompatible isolation fails closed before acquiring the catalog lock', async () => {
  const calls: string[] = [];
  const trx = { raw: async (sql: string) => { calls.push(sql); return { rows: [{ transaction_isolation: 'repeatable read' }] }; } };
  const strapi: any = { db: { inTransaction: () => true, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() } };
  await assert.rejects(withCatalogTransaction(strapi, 'exclusive', async () => undefined), /requires READ COMMITTED/);
  assert.deepEqual(calls, ['SHOW transaction_isolation']);
});

test('an allowed-value list conflict is rejected inside the existing savepoint boundary without changing persisted state', async () => {
  const saved = { allowedValues: ['S', 'M'] };
  const row = { documentId: 'synthetic-variant', attributes: { size: 'M' }, uid: 'plugin::commerce.variant' as const, status: 'draft' as const };
  const definition = { documentId: 'synthetic-definition', categoryId: 'synthetic-category', key: 'size', level: 'variant' as const,
    valueType: 'string' as const, required: false, allowedValues: ['S', 'M'] };
  const calls: string[] = [];
  const parent = { raw: async (sql: string) => {
    calls.push(sql);
    return sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined;
  } };
  const strapi: any = {
    db: {
      inTransaction: () => true,
      transaction: async (callback: (trx: { trx: typeof parent }) => Promise<unknown>) => callback({ trx: parent }),
      savepoint: async (callback: () => Promise<unknown>) => {
        const before = [...saved.allowedValues];
        calls.push('savepoint');
        try { return await callback(); } catch (error) { saved.allowedValues = before; throw error; }
      },
    },
  };
  await assert.rejects(withCatalogTransaction(strapi, 'exclusive', async () => {
    saved.allowedValues = ['S'];
    const errors = validateDefinitionSave({ ...definition, allowedValues: ['S'] }, [definition], [row]);
    if (errors.length) throw new Error(errors[0].reason);
  }), /ATTRIBUTE_DEFINITION_CONFLICT/);
  assert.deepEqual(saved.allowedValues, ['S', 'M']);
  assert.equal(calls[0], 'SHOW transaction_isolation');
  assert.equal(calls[1], 'SELECT pg_advisory_xact_lock(?, ?)');
  assert.equal(calls[2], 'savepoint');
});
