import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { captureOwnerUpgradeBaseline, withOwnerStrapi } from './helpers/owner-host';
import { UIDS } from '../../server/src/uids';

/** Run after Owner has made a recoverable snapshot and separately captured the old installation. */
export async function verifyFeature002Upgrade(): Promise<void> {
  await withOwnerStrapi(async (strapi) => {
    const capturePath = process.env.COMMERCE_PRE_UPGRADE_CAPTURE_OUT;
    assert.ok(capturePath, 'V1 requires the separately captured old-artifact baseline.');
    const before = JSON.parse(readFileSync(capturePath, 'utf8'));
    assert.equal(before.database, process.env.COMMERCE_DATABASE_NAME, 'baseline must belong to this approved disposable copy');
    const schema = strapi.contentTypes[UIDS.definition].attributes;
    assert.equal(schema.displayName.type, 'string');
    assert.equal(schema.displayName.required, false);
    assert.equal(schema.allowedValues.type, 'json');
    assert.equal(schema.allowedValues.required, false);
    for (const uid of [UIDS.category, UIDS.product, UIDS.variant, UIDS.definition]) {
      const oldSchema = before.schema[uid];
      const newSchema = strapi.contentTypes[uid].attributes;
      const additions = Object.keys(newSchema).filter((key) => !Object.hasOwn(oldSchema, key));
      assert.deepEqual(additions.sort(), uid === UIDS.definition ? ['allowedValues', 'displayName'] : [], `unexpected schema additions for ${uid}`);
      for (const [field, oldDefinition] of Object.entries(oldSchema) as [string, any][]) {
        const current = newSchema[field];
        assert.ok(current, `existing schema field disappeared: ${uid}.${field}`);
        for (const property of ['type', 'required', 'default', 'relation', 'target', 'mappedBy', 'inversedBy']) {
          assert.deepEqual(current[property], oldDefinition[property], `existing schema contract changed: ${uid}.${field}.${property}`);
        }
      }
    }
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
    const legacy = (rows: any[]) => rows.map((row) => {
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
      assert.deepEqual(legacy(after[uid]), legacy(before.snapshot[uid]), `retained state changed for ${uid}`);
    }
  });
}

if (process.env.ATTRIBUTE_EDITOR_CAPTURE_OLD === '1') {
  void captureOwnerUpgradeBaseline().then(() => process.stdout.write('pre-upgrade synthetic catalog capture written\n'));
} else if (process.env.ATTRIBUTE_EDITOR_UPGRADE === '1') void verifyFeature002Upgrade();
