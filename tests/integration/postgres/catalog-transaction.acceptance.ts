import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { UIDS } from '../../../server/src/uids';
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
  const outer = strapi.db.transaction(async ({ trx }: any) => {
    await withCatalogTransaction(strapi, 'exclusive', async () => {});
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

  const suffix = randomUUID().replaceAll('-', '');
  const categories = strapi.documents(UIDS.category);
  const products = strapi.documents(UIDS.product);
  const variants = strapi.documents(UIDS.variant);
  const definitions = strapi.documents(UIDS.definition);
  const hasReason = (error: any, reason: string): boolean =>
    error?.name === 'ValidationError' && error?.details?.errors?.some((item: any) => item.reason === reason);
  const forbiddenName = `SYN-DIRECT-${suffix}`;
  await assert.rejects(categories.create({ status: 'published', data: { name: forbiddenName } }),
    (error: any) => hasReason(error, 'EXPLICIT_PUBLICATION_REQUIRED'));
  assert.equal((await categories.findMany({ filters: { name: forbiddenName } })).length, 0);

  const categoryId = process.env.COMMERCE_CATEGORY_DOCUMENT_ID;
  const productId = process.env.COMMERCE_PRODUCT_DOCUMENT_ID;
  assert.ok(categoryId && productId, 'Set synthetic category and product IDs for real mutation races.');
  const race = async (left: Promise<any>, right: Promise<any>, reason: string) => {
    const settled = await Promise.allSettled([left, right]);
    const accepted = settled.filter((item): item is PromiseFulfilledResult<any> => item.status === 'fulfilled');
    const rejected = settled.filter((item): item is PromiseRejectedResult => item.status === 'rejected');
    assert.equal(accepted.length, 1, 'exactly one concurrent operation must commit');
    assert.equal(rejected.length, 1);
    assert.ok(hasReason(rejected[0].reason, reason), `losing operation must reject with ${reason}`);
    return accepted[0].value;
  };
  const sku = `SYN-RACE-${suffix}`;
  const variant = await race(
    variants.create({ data: { sku, product: { set: [{ documentId: productId }] } } }),
    variants.create({ data: { sku, product: { set: [{ documentId: productId }] } } }), 'SKU_CONFLICT');
  assert.equal((await variants.findMany({ filters: { sku } })).length, 1);
  await variants.delete({ documentId: variant.documentId });
  const key = `race_${suffix}`;
  const definitionData = { category: { set: [{ documentId: categoryId }] }, key, level: 'variant', valueType: 'string', required: false };
  const definition = await race(definitions.create({ data: definitionData }), definitions.create({ data: definitionData }), 'ATTRIBUTE_DEFINITION_CONFLICT');
  assert.equal((await definitions.findMany({ filters: { key } })).length, 1);
  await definitions.delete({ documentId: definition.documentId });
  const temporary = await categories.create({ data: { name: `SYN-RELATION-${suffix}` } });
  const childName = `SYN-CHILD-${suffix}`;
  await race(
    products.create({ data: { name: childName, category: { set: [{ documentId: temporary.documentId }] } } }),
    categories.delete({ documentId: temporary.documentId }), 'RELATIONSHIP_CONFLICT');
  const children = await products.findMany({ filters: { name: childName } });
  const retained = await categories.findOne({ documentId: temporary.documentId });
  assert.equal(Boolean(retained), children.length === 1);
  if (children.length) await products.delete({ documentId: children[0].documentId });
  if (retained) await categories.delete({ documentId: temporary.documentId });

  const listDefinitionId = process.env.COMMERCE_V11_LIST_DEFINITION_DOCUMENT_ID;
  const listVariantId = process.env.COMMERCE_V11_LIST_VARIANT_DOCUMENT_ID;
  const listKey = process.env.COMMERCE_V11_LIST_ATTRIBUTE_KEY;
  const nextList = process.env.COMMERCE_V11_NEXT_ALLOWED_VALUES_JSON;
  const nextValue = process.env.COMMERCE_V11_NEXT_ATTRIBUTE_VALUE_JSON;
  assert.ok(listDefinitionId && listVariantId && listKey && nextList && nextValue,
    'Set V11 list/variant IDs, key, and JSON candidate list/value for the independent-connection list race.');
  const candidateList = JSON.parse(nextList);
  const candidateValue = JSON.parse(nextValue);
  assert.ok(Array.isArray(candidateList), 'V11 candidate allowed values must be a typed array.');
  const readListState = async () => ({
    definition: await definitions.findOne({ documentId: listDefinitionId }),
    variant: await variants.findOne({ documentId: listVariantId, status: 'draft' }),
  });
  const listBefore = await readListState();
  assert.ok(listBefore.definition && listBefore.variant, 'V11 requires an existing synthetic list definition and variant.');
  assert.ok(Array.isArray(listBefore.definition.allowedValues));
  assert.ok(listBefore.definition.allowedValues.includes(candidateValue), 'candidate value must be in the original definition list.');
  assert.ok(listBefore.definition.allowedValues.includes(listBefore.variant.attributes?.[listKey]), 'current map must be in the original definition list.');
  assert.notDeepEqual(candidateValue, listBefore.variant.attributes?.[listKey], 'concurrent candidates must be incompatible values.');
  assert.ok(candidateList.includes(listBefore.variant.attributes?.[listKey]), 'definition candidate must preserve the current saved value.');
  assert.equal(candidateList.includes(candidateValue), false, 'definition candidate must remove the concurrent candidate value.');
  const listRace = await Promise.allSettled([
    definitions.update({ documentId: listDefinitionId, data: { allowedValues: candidateList } }),
    variants.update({ documentId: listVariantId, data: { attributes: { ...(listBefore.variant?.attributes ?? {}), [listKey]: candidateValue } } }),
  ]);
  const successes = listRace.filter((item) => item.status === 'fulfilled');
  const failures = listRace.filter((item): item is PromiseRejectedResult => item.status === 'rejected');
  assert.equal(successes.length, 1, 'incompatible list and value candidates must produce exactly one successful mutation.');
  assert.equal(failures.length, 1, 'incompatible list and value candidates must produce exactly one losing operation.');
  assert.ok(['ATTRIBUTE_DEFINITION_CONFLICT', 'ATTRIBUTE_VALUE_INVALID'].some((reason) => hasReason(failures[0].reason, reason)),
    'losing operation must return the authoritative definition or value rejection reason.');
  const listAfter = await readListState();
  assert.ok(Array.isArray(listAfter.definition?.allowedValues));
  assert.ok(listAfter.definition.allowedValues.includes(listAfter.variant?.attributes?.[listKey]),
    'committed variant value must belong to the committed definition list');

  const rollbackBaseline = await readListState();
  const rollbackCandidate = JSON.parse(process.env.COMMERCE_V11_ROLLBACK_ALLOWED_VALUES_JSON ?? 'null');
  assert.ok(Array.isArray(rollbackCandidate), 'V11 requires a rollback candidate list JSON array.');
  assert.notDeepEqual(rollbackCandidate, rollbackBaseline.definition?.allowedValues, 'rollback must mutate the list before the injected failure.');
  assert.ok(rollbackCandidate.includes(rollbackBaseline.variant?.attributes?.[listKey]), 'rollback candidate must be valid for the retained variant value.');
  await assert.rejects(withCatalogTransaction(strapi, 'exclusive', async () => {
    await definitions.update({ documentId: listDefinitionId, data: { allowedValues: rollbackCandidate } });
    throw new Error('injected list postcondition failure');
  }), /injected list postcondition failure/);
  assert.deepEqual(await readListState(), rollbackBaseline, 'caught nested list failure must restore list, values and relations');
}

if (require.main === module) {
  withOwnerStrapi(runCatalogTransactionAcceptance)
    .then(() => process.stdout.write('PostgreSQL transaction acceptance passed; source and environment guards passed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
