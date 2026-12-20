import assert from 'node:assert/strict';
import { CATALOG_LOCK, withCatalogTransaction } from '../../../server/src/services/catalog-transaction';
import { withOwnerStrapi } from '../helpers/owner-host';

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
  let signalLocked!: (pid: number) => void;
  const outerLocked = new Promise<number>((resolve) => { signalLocked = resolve; });
  let waiterPid: number | undefined;
  const outer = withCatalogTransaction(strapi, 'exclusive', async (trx: any) => {
    const [{ pid }] = (await trx.raw('SELECT pg_backend_pid() AS pid')).rows;
    signalLocked(Number(pid));
    await new Promise<void>((resolve) => { finishOuter = resolve; });
  });
  const outerPid = await outerLocked;
  const waiter = withCatalogTransaction(strapi, 'shared', async (trx: any) => {
    const [{ pid }] = (await trx.raw('SELECT pg_backend_pid() AS pid')).rows;
    waiterPid = Number(pid);
  });
  try {
    const deadline = Date.now() + 5000;
    let blocked = false;
    while (Date.now() < deadline) {
      const result = await strapi.db.connection.raw(
        'SELECT pid FROM pg_locks WHERE locktype = \'advisory\' AND classid = ? AND objid = ? AND objsubid = 2 AND granted = false',
        [CATALOG_LOCK.namespace, CATALOG_LOCK.resource],
      );
      if (result.rows.some((row: any) => Number(row.pid) !== outerPid)) { blocked = true; break; }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(blocked, true, 'PostgreSQL must report a waiter on the catalog advisory lock');
    assert.equal(waiterPid, undefined, 'the waiting callback must not run while another connection holds the exclusive lock');
  } finally {
    finishOuter();
  }
  await Promise.all([outer, waiter]);
  assert.ok(waiterPid, 'waiting reader should acquire after the outer transaction releases its lock');
  assert.notEqual(waiterPid, outerPid, 'the conflicting lock proof must use distinct PostgreSQL backends');
}

if (require.main === module) {
  withOwnerStrapi(runCatalogTransactionAcceptance)
    .then(() => process.stdout.write('PostgreSQL transaction acceptance passed; source and environment guards passed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
