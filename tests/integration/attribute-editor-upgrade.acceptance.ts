import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { assertV1CopyAndRecovery, captureOwnerUpgradeBaseline, withOwnerStrapi } from './helpers/owner-host';
import { UIDS } from '../../server/src/uids';

// The old baseline is persisted as JSON: compare the same representation after upgrade.
function serialized<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Run after Owner has made a recoverable snapshot and separately captured the old installation. */
export async function verifyFeature002Upgrade(): Promise<void> {
  const identity = assertV1CopyAndRecovery();
  assert.equal(realpathSync(process.env.COMMERCE_HOST_DIR ?? ''), identity.hostDir, 'The actual upgrade host must be the approved copy before Strapi load.');
  const capturePath = process.env.COMMERCE_PRE_UPGRADE_CAPTURE_OUT;
  assert.ok(capturePath, 'V1 requires the separately captured old-artifact baseline before Strapi load.');
  const before = JSON.parse(readFileSync(capturePath, 'utf8'));
  assert.deepEqual(before.recoverySnapshot, identity.recovery, 'V1 must use the exact verified recovery snapshot captured before installation.');
  assert.equal(before.copyId, identity.copyId);
  assert.equal(before.database, identity.database);
  assert.equal(before.hostDir, identity.hostDir);
  assert.equal(before.sourceSha, '6e26a2b9a2b8628c7f90677c978f7f14a8bfb742');
  assert.equal(before.artifactSha256, 'bb764305f100f4653bcfc4a46e6074f712e3d3edcf7386483a744190b1f4c72d');
  assert.equal(before.nodeVersion, '22.23.4');
  assert.equal(before.strapiVersion, '5.67.0');
  const firstStartup = await withOwnerStrapi(async (strapi) => {
    assert.equal(before.sourceSha, '6e26a2b9a2b8628c7f90677c978f7f14a8bfb742', 'V1 baseline must bind the accepted Feature 001 source.');
    assert.equal(before.artifactSha256, 'bb764305f100f4653bcfc4a46e6074f712e3d3edcf7386483a744190b1f4c72d', 'V1 baseline must bind the accepted Feature 001 artifact.');
    assert.equal(before.nodeVersion, '22.23.4');
    assert.equal(before.strapiVersion, '5.67.0');
    assert.equal(before.copyId, process.env.COMMERCE_UPGRADE_COPY_ID, 'baseline and upgraded artifact must use the same approved copy');
    assert.equal(before.database, process.env.COMMERCE_DATABASE_NAME, 'baseline must belong to this approved disposable copy');
    assert.equal(before.hostDir, realpathSync(process.env.COMMERCE_HOST_DIR ?? ''), 'baseline and upgrade must use the same isolated host copy');
    const schema = strapi.contentTypes[UIDS.definition].attributes;
    assert.equal(schema.displayName.type, 'string');
    assert.equal(schema.displayName.required, false);
    assert.equal(schema.allowedValues.type, 'json');
    assert.equal(schema.allowedValues.required, false);
    for (const uid of [UIDS.category, UIDS.product, UIDS.variant, UIDS.definition]) {
      const oldSchema = before.schema[uid];
      const newSchema = serialized(strapi.contentTypes[uid].attributes);
      const additions = Object.keys(newSchema).filter((key) => !Object.hasOwn(oldSchema, key));
      assert.deepEqual(additions.sort(), uid === UIDS.definition ? ['allowedValues', 'displayName'] : [], `unexpected schema additions for ${uid}`);
      for (const [field, oldDefinition] of Object.entries(oldSchema) as [string, Record<string, unknown>][]) {
        const current = newSchema[field];
        assert.ok(current, `existing schema field disappeared: ${uid}.${field}`);
        for (const property of ['type', 'required', 'default', 'relation', 'target', 'mappedBy', 'inversedBy']) {
          assert.deepEqual(current[property], oldDefinition[property], `existing schema contract changed: ${uid}.${field}.${property}`);
        }
      }
    }
    const physical = serialized(await capturePhysicalState(strapi));
    const previousPhysical = before.physical;
    assert.deepEqual(physical.names, previousPhysical.names, 'physical content/join table set changed');
    const definitionTable = physical.contentTables[UIDS.definition];
    assert.equal(definitionTable, previousPhysical.contentTables[UIDS.definition]);
    const columnKey = (column: any) => `${column.table_name}.${column.column_name}`;
    type PhysicalColumn = { table_name: string; column_name: string; data_type: string; is_nullable: string; column_default: string | null };
    const oldColumns = new Map<string, PhysicalColumn>((previousPhysical.columns as PhysicalColumn[]).map((column) => [columnKey(column), column]));
    const newColumns = new Map<string, PhysicalColumn>((physical.columns as PhysicalColumn[]).map((column) => [columnKey(column), column]));
    const added = [...newColumns.keys()].filter((key) => !oldColumns.has(key)).sort();
    const displayNameColumn = strapi.db.metadata.get(UIDS.definition).attributes.displayName.columnName;
    const allowedValuesColumn = strapi.db.metadata.get(UIDS.definition).attributes.allowedValues.columnName;
    assert.deepEqual(added, [`${definitionTable}.${allowedValuesColumn}`, `${definitionTable}.${displayNameColumn}`].sort(), 'only the two nullable definition columns may be added');
    for (const [key, oldColumn] of oldColumns) {
      const current = newColumns.get(key);
      assert.ok(current, `physical column disappeared: ${key}`);
      for (const property of ['data_type', 'is_nullable', 'column_default'] as const) {
        assert.deepEqual(current[property], oldColumn[property], `physical column changed: ${key}.${property}`);
      }
    }
    for (const key of added) {
      const column = newColumns.get(key);
      assert.ok(column, `new physical column is missing: ${key}`);
      assert.equal(column.is_nullable, 'YES', `${key} must remain nullable`);
      assert.equal(column.column_default, null, `${key} must not backfill a default`);
    }
    const normalizePhysicalRows = (source: Record<string, unknown[]>) => Object.fromEntries(Object.entries(source).map(([table, rows]) => [table,
      rows.map((row) => {
        const copy = { ...(row as Record<string, unknown>) };
        if (table === definitionTable) {
          // Existing baseline rows lack these columns; actual upgraded rows must be null.
          if (Object.hasOwn(copy, displayNameColumn)) assert.equal(copy[displayNameColumn], null);
          if (Object.hasOwn(copy, allowedValuesColumn)) assert.equal(copy[allowedValuesColumn], null);
          delete copy[displayNameColumn];
          delete copy[allowedValuesColumn];
        }
        return copy;
      }).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))),
    ]));
    assert.deepEqual(normalizePhysicalRows(physical.rows), normalizePhysicalRows(previousPhysical.rows), 'retained physical rows, relations, joins or draft anchors changed');
    const categories = await strapi.documents(UIDS.category).findMany({ status: 'draft', limit: 100 });
    const products = await strapi.documents(UIDS.product).findMany({ status: 'draft', limit: 100 });
    const variants = await strapi.documents(UIDS.variant).findMany({ status: 'draft', limit: 100 });
    for (const item of [...categories, ...products, ...variants]) {
      assert.equal(typeof item.attributes, 'object');
      assert.ok(item.documentId);
    }
    const after: Record<string, any[]> = {};
    for (const uid of [UIDS.category, UIDS.product, UIDS.variant]) {
      for (const status of ['draft', 'published']) after[`${uid}:${status}`] = await strapi.documents(uid).findMany({ status, populate: '*' });
    }
    after[UIDS.definition] = await strapi.documents(UIDS.definition).findMany({ populate: '*' });
    const legacy = (rows: any[]) => serialized(rows).map((row) => {
      const { displayName: _label, allowedValues: _list, ...prior } = row;
      return prior;
    }).sort((a, b) => String(a.documentId).localeCompare(String(b.documentId)));
    for (const uid of [UIDS.category, UIDS.product, UIDS.variant]) {
      for (const status of ['draft', 'published']) {
        const key = `${uid}:${status}`;
        assert.deepEqual(legacy(after[key]), legacy(before.snapshot[key]), `retained state changed for ${key}`);
      }
    }
    for (const uid of [UIDS.definition]) {
      for (const row of after[uid]) {
        assert.equal(row.displayName ?? null, null, 'new displayName metadata must remain null until explicit Owner configuration.');
        assert.equal(row.allowedValues ?? null, null, 'new allowedValues metadata must remain null until explicit Owner configuration.');
      }
      assert.deepEqual(legacy(after[uid]), legacy(before.snapshot[uid]), `retained state changed for ${uid}`);
    }
    return physical;
  });
  const secondStartup = await withOwnerStrapi(async (strapi) => serialized(await capturePhysicalState(strapi)));
  assert.deepEqual(secondStartup, firstStartup, 'second native startup must be idempotent for physical schema and rows');
}

async function capturePhysicalState(strapi: any): Promise<any> {
  const uids = [UIDS.category, UIDS.product, UIDS.variant, UIDS.definition];
  const names = new Set<string>();
  const contentTables: Record<string, string> = {};
  for (const uid of uids) {
    const metadata = strapi.db.metadata.get(uid);
    contentTables[uid] = metadata.tableName;
    names.add(metadata.tableName);
    for (const attribute of Object.values(metadata.attributes) as Array<Record<string, any>>) {
      if (typeof attribute.joinTable?.name === 'string') names.add(attribute.joinTable.name);
      if (typeof attribute.joinTable?.tableName === 'string') names.add(attribute.joinTable.tableName);
    }
  }
  const sortedNames = [...names].sort();
  const columns = await strapi.db.connection('information_schema.columns').select('table_name', 'column_name', 'data_type', 'is_nullable', 'column_default', 'ordinal_position')
    .where({ table_schema: 'public' }).whereIn('table_name', sortedNames).orderBy(['table_name', 'ordinal_position']);
  const rows: Record<string, unknown[]> = {};
  for (const tableName of sortedNames) {
    const data = await strapi.db.connection(tableName).select('*');
    rows[tableName] = data.sort((left: unknown, right: unknown) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  }
  return { names: sortedNames, contentTables, columns, rows };
}

if (process.env.ATTRIBUTE_EDITOR_CAPTURE_OLD === '1') {
  void captureOwnerUpgradeBaseline().then(() => process.stdout.write('pre-upgrade synthetic catalog capture written\n'));
} else if (process.env.ATTRIBUTE_EDITOR_UPGRADE === '1') void verifyFeature002Upgrade();
