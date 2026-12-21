import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { assertApprovedSource, assertV1CopyAndRecovery, capturePhysicalCatalog, withOwnerStrapi } from './helpers/owner-host';
import { UIDS } from '../../server/src/uids';

/** Owner-run V1 after installing the exact candidate package in a protected copy. */
export async function verifyProductCollectionsUpgrade(): Promise<void> {
  const identity = assertV1CopyAndRecovery();
  assert.equal(realpathSync(process.env.COMMERCE_HOST_DIR ?? ''), identity.hostDir);
  const capturePath = process.env.COMMERCE_PRE_UPGRADE_CAPTURE_OUT;
  assert.ok(capturePath, 'V1 requires the Feature 002 baseline capture before installing Feature 003.');
  const before = JSON.parse(readFileSync(capturePath, 'utf8'));
  assert.deepEqual(before.recoverySnapshot, identity.recovery);
  assert.equal(before.sourceSha, 'e34a360e177d6de84ceb0343bd5f38dd540bc0a4');
  assert.equal(before.artifactSha256, '1366c3bbe3eb346726d481457554f04800eaebbf67b770db2759bcbf4e79677c');
  await withOwnerStrapi(async (strapi) => {
    assert.equal(strapi.contentTypes[UIDS.collection].options.draftAndPublish, true);
    assert.equal(strapi.contentTypes[UIDS.product].attributes.collections.relation, 'manyToMany');
    assert.equal(strapi.contentTypes[UIDS.product].attributes.collections.inversedBy, undefined);
    assert.equal(strapi.contentTypes[UIDS.product].attributes.collectionMembershipIds.type, 'json');
    assert.equal(strapi.contentTypes[UIDS.product].attributes.collectionMembershipIds.private, true);
    for (const uid of [UIDS.category, UIDS.product, UIDS.variant, UIDS.definition]) {
      const oldSchema = before.schema[uid] as Record<string, any>;
      for (const [field, definition] of Object.entries(oldSchema)) {
        assert.deepEqual(JSON.parse(JSON.stringify(strapi.contentTypes[uid].attributes[field])), definition, `legacy schema changed for ${uid}.${field}`);
      }
    }
    for (const status of ['draft', 'published']) {
      const current = await strapi.documents(UIDS.product).findMany({ status, populate: '*' });
      const old = before.snapshot[`${UIDS.product}:${status}`] as any[];
      const oldById = new Map(old.map((row) => [row.documentId, row]));
      for (const product of current) {
        const previous: any = oldById.get(product.documentId);
        assert.ok(previous, `legacy product missing or replaced: ${product.documentId}`);
        const legacyProduct = { ...product };
        delete legacyProduct.collections;
        delete legacyProduct.collectionMembershipIds;
        assert.deepEqual(JSON.parse(JSON.stringify(legacyProduct)), previous, `legacy product data changed: ${product.documentId}`);
        assert.equal(product.collectionMembershipIds ?? null, null, 'legacy Product membership must remain null until a guarded Product Save');
      }
      assert.equal(current.length, old.length);
    }
    const physical: any = await capturePhysicalCatalog(strapi);
    const oldPhysical: any = before.physical;
    for (const table of oldPhysical.names as string[]) assert.ok(physical.names.includes(table), `legacy table disappeared: ${table}`);
    for (const [uid, table] of Object.entries(oldPhysical.contentTables) as [string, string][]) {
      assert.equal(physical.contentTables[uid], table, `legacy table identity changed for ${uid}`);
    }
    const membershipColumn = strapi.db.metadata.get(UIDS.product).attributes.collectionMembershipIds.columnName;
    const oldColumnKeys = new Set((oldPhysical.columns as any[]).map((column) => `${column.table_name}.${column.column_name}`));
    const additions = (physical.columns as any[]).filter((column) => !oldColumnKeys.has(`${column.table_name}.${column.column_name}`));
    const newTables = (physical.names as string[]).filter((table: string) => !(oldPhysical.names as string[]).includes(table));
    assert.ok(additions.some((column) => column.table_name === physical.contentTables[UIDS.product] && column.column_name === membershipColumn),
      'nullable Product membership column must be added');
    const membership = additions.find((column) => column.table_name === physical.contentTables[UIDS.product] && column.column_name === membershipColumn);
    assert.ok(membership);
    assert.equal(membership.is_nullable, 'YES');
    assert.equal(membership.column_default, null);
    assert.ok(['json', 'jsonb'].includes(membership.data_type));
    for (const column of additions) {
      if (column.table_name === physical.contentTables[UIDS.product] && column.column_name === membershipColumn) continue;
      assert.ok(newTables.includes(column.table_name), `unexpected added column on legacy table ${column.table_name}.${column.column_name}`);
    }
    for (const [table, oldRows] of Object.entries(oldPhysical.rows) as [string, any[]][]) {
      const currentRows = (physical.rows[table] as any[]).map((row) => {
        const copy = { ...row };
        if (table === physical.contentTables[UIDS.product]) delete copy[membershipColumn];
        return copy;
      });
      const old = oldRows.map((row) => ({ ...row }));
      assert.deepEqual(currentRows, old, `legacy physical data changed in ${table}`);
    }
  });
}

if (require.main === module) {
  assertApprovedSource();
  verifyProductCollectionsUpgrade()
    .then(() => process.stdout.write('product collections V1 upgrade acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
