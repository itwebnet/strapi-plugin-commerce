export const CATALOG_LOCK = { namespace: 1668246893, resource: 1 } as const;

type KnexTransaction = { raw: (sql: string, bindings?: unknown[]) => Promise<unknown>; transaction: <T>(callback: (trx: KnexTransaction) => Promise<T>) => Promise<T> };
type Database = {
  inTransaction: () => boolean;
  savepoint: <T>(callback: () => Promise<T>) => Promise<T>;
  transaction: <T>(callback: (context: { trx: KnexTransaction }) => Promise<T>) => Promise<T>;
};

async function lock(trx: KnexTransaction, mode: 'shared' | 'exclusive'): Promise<void> {
  const fn = mode === 'shared' ? 'pg_advisory_xact_lock_shared' : 'pg_advisory_xact_lock';
  await trx.raw(`SELECT ${fn}(?, ?)`, [CATALOG_LOCK.namespace, CATALOG_LOCK.resource]);
}

async function assertReadCommitted(trx: KnexTransaction): Promise<void> {
  const result: any = await trx.raw('SHOW transaction_isolation');
  const isolation = result?.rows?.[0]?.transaction_isolation;
  if (isolation !== 'read committed') throw new Error(`Catalog transaction requires READ COMMITTED isolation; received ${String(isolation)}.`);
}

/**
 * Run the complete guarded operation under one transaction-scoped catalog lock.
 * Existing transaction callers get a savepoint around the full callback so a
 * caught middleware postcondition failure cannot preserve its native write.
 */
export async function withCatalogTransaction<T>(strapi: { db: Database }, mode: 'shared' | 'exclusive', callback: (trx: KnexTransaction) => Promise<T>): Promise<T> {
  const nested = strapi.db.inTransaction();
  return strapi.db.transaction(async ({ trx }) => {
    if (!nested) await trx.raw('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await assertReadCommitted(trx);
    await lock(trx, mode);
    // Join the savepoint's active Strapi transaction, not the parent
    // transactor. Both native writes and explicit callback queries then use
    // the same guarded savepoint on the locked connection.
    return strapi.db.savepoint(() => strapi.db.transaction(({ trx: guardedTrx }) => callback(guardedTrx)));
  });
}

export function withReadLock<T>(strapi: { db: Database }, callback: (trx: KnexTransaction) => Promise<T>): Promise<T> {
  return withCatalogTransaction(strapi, 'shared', callback);
}
