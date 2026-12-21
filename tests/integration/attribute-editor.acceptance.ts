import assert from 'node:assert/strict';
import { assertApprovedSource, assertLocalOrigin, assertRunningOwnerHost, withOwnerStrapi } from './helpers/owner-host';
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
  await assertRunningOwnerHost(baseUrl);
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
  const expectedRejection = (result: { response: Response; json: any }, name: string) => {
    assert.equal(result.response.status, 400, `${name} must return native validation status 400`);
    const expectedReason = required(`COMMERCE_${name}_EXPECTED_REASON`);
    const expectedPath = JSON.parse(required(`COMMERCE_${name}_EXPECTED_PATH_JSON`));
    const errors = result.json?.error?.details?.errors;
    assert.ok(Array.isArray(errors), `${name} must return native ValidationError details`);
    assert.ok(errors.some((item: any) => item.reason === expectedReason && JSON.stringify(item.path) === JSON.stringify(expectedPath)),
      `${name} must return exact reason ${expectedReason} at ${JSON.stringify(expectedPath)}`);
  };
  const captureState = async (uid: string, id: string) => {
    const entity = await entityRequest(uid, id);
    assert.equal(entity.response.status, 200);
    const relationFields = (process.env.COMMERCE_REJECTED_RELATION_FIELDS ?? '').split(',').map((field) => field.trim()).filter(Boolean);
    const relations: Record<string, unknown> = {};
    for (const field of relationFields) {
      const response = await fetch(`${baseUrl}/content-manager/relations/${uid}/${encodeURIComponent(id)}/${encodeURIComponent(field)}?status=draft`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      assert.equal(response.status, 200, `read relation ${field} before/after rejection`);
      relations[field] = await response.json();
    }
    return { entity: entity.json, relations };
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
    const readRelatedDraft = async (uid: string, id: string, field: string) => {
      const response = await fetch(`${baseUrl}/content-manager/relations/${uid}/${encodeURIComponent(id)}/${field}?status=draft&page=1&pageSize=10`, {
        headers: { authorization: `Bearer ${token}` },
      });
      assert.equal(response.status, 200, `native relation read ${uid}.${field}`);
      const body = await response.json() as { results?: Array<{ documentId?: string }>; pagination?: { total?: number } };
      assert.ok(Array.isArray(body.results), 'native relation endpoint must return result documents, not relation counts');
      assert.equal(body.results.length, 1, `expected exactly one readable draft relation for ${uid}.${field}`);
      const relatedId = body.results[0].documentId;
      assert.ok(relatedId);
      return relatedId;
    };
    const categoryId = await readRelatedDraft(UIDS.product, productId, 'category');
    const parentProductId = await readRelatedDraft(UIDS.variant, variantId, 'product');
    assert.equal(parentProductId, productId, 'variant must use the configured synthetic product');
    assert.equal(await readRelatedDraft(UIDS.product, parentProductId, 'category'), categoryId,
      'variant parent product must resolve to the same readable category');
    for (const [uid, id] of [[UIDS.category, categoryId], [UIDS.product, productId], [UIDS.product, parentProductId]] as const) {
      const draft = await entityRequest(uid, id);
      assert.equal(draft.response.status, 200);
      assert.equal(data(draft.json).documentId, id, 'every parent and category draft identity must be confirmed independently');
    }
    return;
  }
  if (scenario === 'V4' || scenario === 'V6' || scenario === 'V7' || scenario === 'V8') {
    assert.ok(token);
    const uid = required('COMMERCE_REJECTED_ENTITY_UID');
    const id = required('COMMERCE_REJECTED_ENTITY_DOCUMENT_ID');
    const body = JSON.parse(required(`COMMERCE_${scenario}_REJECTED_BODY_JSON`));
    const before = await captureState(uid, id);
    const rejected = await entityRequest(uid, id, 'PUT', body);
    expectedRejection(rejected, scenario);
    const after = await captureState(uid, id);
    assert.deepEqual(after, before, `${scenario} must leave stored data unchanged`);
    return;
  }
  if (scenario === 'V5') {
    assert.ok(token);
    const id = required('COMMERCE_INCOMPLETE_DRAFT_DOCUMENT_ID');
    const saved = await entityRequest(UIDS.category, id, 'PUT', JSON.parse(required('COMMERCE_V5_DRAFT_SAVE_BODY_JSON')), token);
    assert.equal(saved.response.status, 200, 'incomplete draft save must remain allowed');
    const beforePublish = await captureState(UIDS.category, id);
    const publish = await fetch(`${baseUrl}/content-manager/collection-types/${UIDS.category}/${encodeURIComponent(id)}/actions/publish`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}',
    });
    let publishJson: any;
    try { publishJson = await publish.json(); } catch { publishJson = undefined; }
    expectedRejection({ response: publish, json: publishJson }, 'V5_PUBLISH');
    assert.deepEqual(await captureState(UIDS.category, id), beforePublish, 'rejected publication must preserve draft and relation state');
    return;
  }
  if (scenario === 'V9') {
    assert.ok(readOnly);
    assert.ok(token);
    const restrictedEditor = required('COMMERCE_V9_RESTRICTED_EDITOR_TOKEN');
    assert.notEqual(restrictedEditor, token, 'V9 requires a distinct restricted write-capable actor');
    assert.notEqual(restrictedEditor, readOnly, 'V9 read-only denial and restricted write-capable conflict actors must be distinct');
    const uid = required('COMMERCE_REJECTED_ENTITY_UID');
    const id = required('COMMERCE_REJECTED_ENTITY_DOCUMENT_ID');
    const beforeResult = await entityRequest(uid, id, 'GET', undefined, token);
    assert.equal(beforeResult.response.status, 200);
    const before = await captureState(uid, id);
    const denied = await entityRequest(uid, id, 'PUT', JSON.parse(required('COMMERCE_V9_DENIED_BODY_JSON')), readOnly);
    assert.ok([401, 403].includes(denied.response.status));
    const after = await captureState(uid, id);
    assert.deepEqual(after, before);
    const conflictBody = JSON.parse(required('COMMERCE_V9_MIXED_CONFLICT_BODY_JSON'));
    const conflict = await entityRequest(uid, id, 'PUT', conflictBody, restrictedEditor);
    expectedRejection(conflict, 'V9_CONFLICT');
    const errorText = JSON.stringify(conflict.json ?? {});
    for (const protectedToken of required('COMMERCE_V9_PROTECTED_TOKENS').split(',').map((item) => item.trim()).filter(Boolean)) {
      assert.equal(errorText.includes(protectedToken), false, 'hidden identifiers, keys and values must not appear in error output');
    }
    const visibleId = required('COMMERCE_V9_VISIBLE_DOCUMENT_ID');
    assert.ok(errorText.includes(visibleId), 'readable conflict identity should remain actionable');
    assert.deepEqual(await captureState(uid, id), before, 'mixed hidden conflict must leave all visible state unchanged');
    return;
  }
  if (scenario === 'V10') {
    assert.ok(token);
    await runCatalogManagementHttpAcceptance(baseUrl);
    const uid = UIDS.definition;
    const id = required('COMMERCE_V10_USED_LIST_DEFINITION_ID');
    const beforeDefinition = await captureState(uid, id);
    const beforeRecord = await captureState(required('COMMERCE_V10_USED_RECORD_UID'), required('COMMERCE_V10_USED_RECORD_DOCUMENT_ID'));
    const rejected = await entityRequest(uid, id, 'PUT', JSON.parse(required('COMMERCE_V10_REMOVE_IN_USE_OPTION_BODY_JSON')));
    expectedRejection(rejected, 'V10_LIST');
    assert.deepEqual(await captureState(uid, id), beforeDefinition, 'removing an in-use allowed value must not commit');
    assert.deepEqual(await captureState(required('COMMERCE_V10_USED_RECORD_UID'), required('COMMERCE_V10_USED_RECORD_DOCUMENT_ID')),
      beforeRecord, 'list rejection must preserve value maps and parent relations');
    const bulkUid = required('COMMERCE_V10_BULK_UID');
    const bulkIds = required('COMMERCE_V10_BULK_DOCUMENT_IDS').split(',').map((item) => item.trim()).filter(Boolean);
    assert.ok(bulkIds.length > 1, 'V10 bulk regression requires a valid and invalid synthetic member');
    const bulkBefore = await Promise.all(bulkIds.map((bulkId) => captureState(bulkUid, bulkId)));
    const bulkResponse = await fetch(`${baseUrl}/content-manager/collection-types/${bulkUid}/actions/bulkPublish`, {
      method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ documentIds: bulkIds }),
    });
    let bulkJson: any;
    try { bulkJson = await bulkResponse.json(); } catch { bulkJson = undefined; }
    expectedRejection({ response: bulkResponse, json: bulkJson }, 'V10_BULK');
    assert.deepEqual(await Promise.all(bulkIds.map((bulkId) => captureState(bulkUid, bulkId))), bulkBefore,
      'mixed list-invalid bulk publication must roll back every selected record');
    return;
  }
  if (scenario === 'V12') {
    await runPublicCatalogAcceptance(baseUrl);
    const productId = required('COMMERCE_PRODUCT_DOCUMENT_ID');
    const expectedDto = JSON.parse(required('COMMERCE_V12_EXPECTED_PUBLIC_PRODUCT_DTO_JSON'));
    const detail = await fetch(`${baseUrl}/api/commerce/catalog/products/${encodeURIComponent(productId)}`);
    assert.equal(detail.status, 200);
    const body = await detail.json() as { data?: unknown };
    assert.deepEqual(body.data, expectedDto, 'display-name and allowed-list changes must preserve the baseline public product DTO');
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
