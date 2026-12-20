import assert from 'node:assert/strict';
import { CATALOG_LOCK, withCatalogTransaction } from '../../../server/src/services/catalog-transaction';

/** Owner-only: call from an initialized pinned Strapi 5.67.0 PostgreSQL host. */
export async function runCatalogTransactionAcceptance(strapi: any): Promise<void> {
  await strapi.db.transaction(async ({ trx }: any) => {
    const [{ transaction_isolation: isolation }] = (await trx.raw('SHOW transaction_isolation')).rows;
    const [{ server_version_num: serverVersion }] = (await trx.raw('SHOW server_version_num')).rows;
    assert.equal(isolation, 'read committed');
    assert.ok(Number(serverVersion) >= 170000 && Number(serverVersion) < 180000, `expected PostgreSQL 17, received ${serverVersion}`);
    await trx.raw('CREATE TEMP TABLE commerce_guard_probe (value text PRIMARY KEY) ON COMMIT DROP');
    await assert.rejects(withCatalogTransaction(strapi, 'exclusive', async (nested: any) => {
      await nested.raw("INSERT INTO commerce_guard_probe(value) VALUES ('rolled-back')");
      throw new Error('injected guarded postcondition failure');
    }), /injected guarded postcondition failure/);
    const rows = await trx.raw('SELECT value FROM commerce_guard_probe');
    assert.equal(rows.rows.length, 0, 'nested savepoint must roll back writes before a caller catches the error');
  });

  let finishOuter!: () => void;
  let signalLocked!: () => void;
  const outerLocked = new Promise<void>((resolve) => { signalLocked = resolve; });
  let acquired!: () => void;
  let waiterHasLock = false;
  const waiterAcquired = new Promise<void>((resolve) => { acquired = () => { waiterHasLock = true; resolve(); }; });
  const outer = withCatalogTransaction(strapi, 'exclusive', async () => {
    signalLocked();
    await new Promise<void>((resolve) => { finishOuter = resolve; });
  });
  await outerLocked;
  const waiter = withCatalogTransaction(strapi, 'shared', async () => {
    acquired();
  });
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(waiterHasLock, false, 'shared lock must wait while the outer exclusive lock is held');
  finishOuter();
  await Promise.all([outer, waiter]);
  assert.equal(waiterHasLock, true, 'waiting reader should acquire after the outer transaction releases its lock');
}
