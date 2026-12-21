import assert from 'node:assert/strict';
import { assertApprovedSource, assertLocalOrigin, withOwnerStrapi } from './helpers/owner-host';
import { UIDS } from '../../server/src/uids';
import { runCatalogManagementHttpAcceptance } from './catalog-management.acceptance';
import { runPublicCatalogAcceptance } from './public-catalog.acceptance';
import { runCatalogTransactionAcceptance } from './postgres/catalog-transaction.acceptance';

type Scenario = 'V2' | 'V3' | 'V4' | 'V5' | 'V6' | 'V7' | 'V8' | 'V9' | 'V10' | 'V11' | 'V12';

async function assertSchema(strapi: any) {
  const definition = strapi.contentTypes[UIDS.definition];
  assert.equal(definition.attributes.displayName.type, 'string');
  assert.equal(definition.attributes.allowedValues.type, 'json');
  for (const uid of [UIDS.category, UIDS.product, UIDS.variant]) {
    assert.equal(strapi.contentTypes[uid].attributes.attributes.type, 'json');
  }
}

async function assertExistingCatalogInvariants(strapi: any) {
  const category = await strapi.documents(UIDS.category).findMany({ status: 'published', limit: 1 });
  const product = await strapi.documents(UIDS.product).findMany({ status: 'published', limit: 1 });
  const variant = await strapi.documents(UIDS.variant).findMany({ status: 'published', limit: 1 });
  for (const row of [...category, ...product, ...variant]) {
    if (row.attributes !== undefined) assert.equal(typeof row.attributes, 'object');
  }
}

export async function runAttributeEditorAcceptance(scenario: Scenario): Promise<void> {
  const baseUrl = assertLocalOrigin(process.env.COMMERCE_BASE_URL ?? '');
  const token = process.env.COMMERCE_ADMIN_TOKEN;
  const readOnly = process.env.COMMERCE_READONLY_ADMIN_TOKEN;
  const entityRequest = async (uid: string, id: string, method = 'GET', body?: unknown, bearer = token) => {
    const response = await fetch(`${baseUrl}/content-manager/collection-types/${uid}/${encodeURIComponent(id)}?status=draft`, {
      method, headers: { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let json: any;
    try { json = await response.json(); } catch { json = undefined; }
    return { response, json };
  };
  const data = (body: any) => body?.data ?? body;
  const required = (name: string) => {
    const value = process.env[name];
    assert.ok(value, `Set ${name} to the approved synthetic fixture value.`);
    return value!;
  };
  if (scenario === 'V2') {
    const ids = required('COMMERCE_ATTRIBUTE_DEFINITION_IDS').split(',').map((id) => id.trim()).filter(Boolean);
    assert.ok(token);
    for (const id of ids) {
      const result = await entityRequest(UIDS.definition, id);
      assert.equal(result.response.status, 200);
      assert.equal(data(result.json).documentId, id);
      assert.ok(['string', 'integer', 'number', 'boolean'].includes(data(result.json).valueType));
      assert.ok(data(result.json).key);
    }
    return;
  }
  if (scenario === 'V3') {
    const productId = required('COMMERCE_PRODUCT_DOCUMENT_ID');
    const variantId = required('COMMERCE_VARIANT_DOCUMENT_ID');
    assert.ok(token);
    const [product, variant] = await Promise.all([entityRequest(UIDS.product, productId), entityRequest(UIDS.variant, variantId)]);
    assert.equal(product.response.status, 200);
    assert.equal(variant.response.status, 200);
    assert.ok(data(product.json).category?.documentId);
    assert.ok(data(variant.json).product?.documentId);
    return;
  }
  if (scenario === 'V4' || scenario === 'V6' || scenario === 'V7' || scenario === 'V8') {
    assert.ok(token);
    const uid = required('COMMERCE_REJECTED_ENTITY_UID');
    const id = required('COMMERCE_REJECTED_ENTITY_DOCUMENT_ID');
    const body = JSON.parse(required(`COMMERCE_${scenario}_REJECTED_BODY_JSON`));
    const before = data((await entityRequest(uid, id)).json);
    const rejected = await entityRequest(uid, id, 'PUT', body);
    assert.equal(rejected.response.status, 400, `${scenario} incompatible change must be rejected`);
    assert.ok(Array.isArray(rejected.json?.error?.details?.errors));
    const after = data((await entityRequest(uid, id)).json);
    assert.deepEqual(after, before, `${scenario} must leave stored data unchanged`);
    return;
  }
  if (scenario === 'V5') {
    assert.ok(token);
    const id = required('COMMERCE_INCOMPLETE_DRAFT_DOCUMENT_ID');
    const saved = await entityRequest(UIDS.category, id, 'PUT', JSON.parse(required('COMMERCE_V5_DRAFT_SAVE_BODY_JSON')), token);
    assert.equal(saved.response.status, 200, 'incomplete draft save must remain allowed');
    const publish = await fetch(`${baseUrl}/content-manager/collection-types/${UIDS.category}/${encodeURIComponent(id)}/actions/publish`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}',
    });
    assert.equal(publish.status, 400);
    return;
  }
  if (scenario === 'V9') {
    assert.ok(readOnly);
    assert.ok(token);
    const uid = required('COMMERCE_REJECTED_ENTITY_UID');
    const id = required('COMMERCE_REJECTED_ENTITY_DOCUMENT_ID');
    const beforeResult = await entityRequest(uid, id, 'GET', undefined, token);
    assert.equal(beforeResult.response.status, 200);
    const before = data(beforeResult.json);
    const denied = await entityRequest(uid, id, 'PUT', JSON.parse(required('COMMERCE_V9_DENIED_BODY_JSON')), readOnly);
    assert.ok([401, 403].includes(denied.response.status));
    const after = data((await entityRequest(uid, id, 'GET', undefined, token)).json);
    assert.deepEqual(after, before);
    return;
  }
  if (scenario === 'V10') {
    await runCatalogManagementHttpAcceptance(baseUrl);
    return;
  }
  if (scenario === 'V12') {
    await runPublicCatalogAcceptance(baseUrl);
    return;
  }
  if (scenario === 'V11') {
    await withOwnerStrapi(async (strapi) => { await assertSchema(strapi); await runCatalogTransactionAcceptance(strapi); });
  }
}

if (process.env.ATTRIBUTE_EDITOR_SCENARIO) {
  const scenario = process.env.ATTRIBUTE_EDITOR_SCENARIO as Scenario;
  if (!/^V(?:[2-9]|1[0-2])$/.test(scenario)) throw new Error('ATTRIBUTE_EDITOR_SCENARIO must be V2–V12.');
  assertApprovedSource();
  void runAttributeEditorAcceptance(scenario);
}
