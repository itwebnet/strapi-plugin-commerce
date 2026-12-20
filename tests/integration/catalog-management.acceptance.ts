import assert from 'node:assert/strict';
import { assertApprovedSource } from './helpers/owner-host';

const uid = {
  category: 'plugin::commerce.category',
  definition: 'plugin::commerce.attribute-definition',
  product: 'plugin::commerce.product',
  variant: 'plugin::commerce.variant',
};

async function request(baseUrl: string, path: string, token?: string, method = 'GET', body?: unknown): Promise<{ response: Response; json: any }> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
    method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let json: any;
  try { json = await response.json(); } catch { json = undefined; }
  return { response, json };
}

function payloadData(body: any): any { return body?.data ?? body; }

function assertDenied(status: number, label: string): void {
  assert.ok(status === 401 || status === 403, `${label} returned ${status}, expected 401/403`);
}

export async function runCatalogManagementHttpAcceptance(baseUrl: string): Promise<void> {
  const adminToken = process.env.COMMERCE_ADMIN_TOKEN;
  const readOnlyToken = process.env.COMMERCE_READONLY_ADMIN_TOKEN;
  const endUserToken = process.env.COMMERCE_END_USER_TOKEN;
  const productId = process.env.COMMERCE_PRODUCT_DOCUMENT_ID;
  const variantId = process.env.COMMERCE_VARIANT_DOCUMENT_ID;
  const categoryId = process.env.COMMERCE_CATEGORY_DOCUMENT_ID;
  const definitionId = process.env.COMMERCE_DEFINITION_DOCUMENT_ID;
  const publishValidCategory = process.env.COMMERCE_BULK_PUBLISH_VALID_CATEGORY_ID;
  const publishInvalidCategory = process.env.COMMERCE_BULK_PUBLISH_INVALID_CATEGORY_ID;
  const deleteVariantA = process.env.COMMERCE_BULK_DELETE_VARIANT_A_ID;
  const deleteVariantB = process.env.COMMERCE_BULK_DELETE_VARIANT_B_ID;
  assert.ok(adminToken, 'Set COMMERCE_ADMIN_TOKEN for a synthetic catalog administrator.');
  assert.ok(readOnlyToken, 'Set COMMERCE_READONLY_ADMIN_TOKEN for a Content Manager read-only admin.');
  assert.ok(endUserToken, 'Set COMMERCE_END_USER_TOKEN for an authenticated end-user.');
  assert.ok(productId && variantId && categoryId && definitionId, 'Set synthetic product, variant, category and definition documentId values.');
  assert.ok(publishValidCategory && publishInvalidCategory, 'Set one valid and one incomplete synthetic draft category for bulk publish rollback.');
  assert.ok(deleteVariantA && deleteVariantB, 'Set the two complete variants that are the only complete stored variants of one published product.');

  const root = baseUrl.replace(/\/$/, '');
  const categories = await request(root, '/api/commerce/catalog/categories');
  assert.equal(categories.response.status, 200);
  assert.ok(Array.isArray(categories.json.data));
  assert.equal(typeof categories.json.meta?.hasMore, 'boolean');
  const invalidQuery = await request(root, '/api/commerce/catalog/products?status=draft');
  assert.equal(invalidQuery.response.status, 400);
  const hidden = await request(root, '/api/commerce/catalog/products/not-a-public-document');
  assert.equal(hidden.response.status, 404);
  const genericContentApi = await request(root, '/api/categories');
  assert.ok([401, 403, 404].includes(genericContentApi.response.status), `unexpected generic CRUD response ${genericContentApi.response.status}`);
  const genericDefinitionApi = await request(root, '/api/attribute-definitions');
  assert.ok([401, 403, 404].includes(genericDefinitionApi.response.status), `unexpected generic definition response ${genericDefinitionApi.response.status}`);
  const publicWrite = await request(root, '/api/commerce/catalog/products', undefined, 'POST', { name: 'SYN-RBAC-REJECT' });
  assert.ok([401, 403, 404, 405].includes(publicWrite.response.status), `unexpected public write response ${publicWrite.response.status}`);

  const variantPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}?status=draft`;
  const beforeResult = await request(root, variantPath, adminToken);
  assert.equal(beforeResult.response.status, 200, 'administrator must read the synthetic variant through Content Manager');
  const before = payloadData(beforeResult.json);
  assert.equal(before.documentId, variantId);
  const rejected = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}`,
    adminToken, 'PUT', { priceAmount: '-1', stock: -1 });
  assert.equal(rejected.response.status, 400);
  assert.equal(rejected.json?.error?.name, 'ValidationError');
  const errors = rejected.json?.error?.details?.errors;
  assert.ok(Array.isArray(errors) && errors.some((error: any) => error.path === 'priceAmount' && error.reason === 'INVALID_PRICE'));
  assert.ok(errors.some((error: any) => error.path === 'stock' && error.reason === 'INVALID_STOCK'));
  const after = payloadData((await request(root, variantPath, adminToken)).json);
  for (const key of ['sku', 'attributes', 'priceAmount', 'currency', 'stock', 'product']) assert.deepEqual(after[key], before[key], `${key} changed after rejected save`);

  const duplicateClone = await request(root, `/content-manager/collection-types/${uid.variant}/clone/${encodeURIComponent(variantId)}`,
    adminToken, 'POST', {});
  assert.equal(duplicateClone.response.status, 400, 'cloning a variant must reject the duplicate logical SKU');
  assert.ok(duplicateClone.json?.error?.details?.errors?.some((error: any) => error.path === 'sku' && error.reason === 'SKU_CONFLICT'));
  const cloneAfter = payloadData((await request(root, variantPath, adminToken)).json);
  assert.equal(cloneAfter.documentId, variantId);
  assert.equal(cloneAfter.sku, before.sku);

  const validCategoryBefore = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(publishValidCategory)}?status=draft`, adminToken);
  const invalidCategoryBefore = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(publishInvalidCategory)}?status=draft`, adminToken);
  assert.equal(validCategoryBefore.response.status, 200);
  assert.equal(invalidCategoryBefore.response.status, 200);
  const mixedPublish = await request(root, `/content-manager/collection-types/${uid.category}/actions/bulkPublish`, adminToken, 'POST', {
    documentIds: [publishValidCategory, publishInvalidCategory],
  });
  assert.equal(mixedPublish.response.status, 400, 'mixed valid/invalid native bulk publication must fail');
  for (const id of [publishValidCategory, publishInvalidCategory]) {
    const draft = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(id)}?status=draft`, adminToken);
    const published = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(id)}?status=published`, adminToken);
    assert.equal(draft.response.status, 200, `draft ${id} must remain after bulk rollback`);
    assert.notEqual(published.response.status, 200, `category ${id} was partially published`);
  }

  const deleteAPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(deleteVariantA)}?status=draft`;
  const deleteBPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(deleteVariantB)}?status=draft`;
  const [deleteBeforeA, deleteBeforeB] = await Promise.all([request(root, deleteAPath, adminToken), request(root, deleteBPath, adminToken)]);
  assert.equal(deleteBeforeA.response.status, 200);
  assert.equal(deleteBeforeB.response.status, 200);
  const mixedDelete = await request(root, `/content-manager/collection-types/${uid.variant}/actions/bulkDelete`, adminToken, 'POST', {
    documentIds: [deleteVariantA, deleteVariantB],
  });
  assert.equal(mixedDelete.response.status, 400, 'bulk delete cannot remove every complete variant from a retained published product');
  for (const [id, beforeDelete] of [[deleteVariantA, payloadData(deleteBeforeA.json)], [deleteVariantB, payloadData(deleteBeforeB.json)]] as const) {
    const afterDelete = payloadData((await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(id)}?status=draft`, adminToken)).json);
    assert.equal(afterDelete.documentId, id, 'bulk delete rollback must preserve every selected document');
    assert.equal(afterDelete.sku, beforeDelete.sku);
  }

  const directPublishedCreate = await request(root, `/content-manager/collection-types/${uid.variant}`, adminToken, 'POST', {
    product: { connect: [{ documentId: productId }] }, sku: `SYN-REJECT-${Date.now()}`, status: 'published',
  });
  assert.equal(directPublishedCreate.response.status, 400);
  const directError = directPublishedCreate.json?.error;
  assert.equal(directError?.name, 'ValidationError');
  assert.ok(directError?.details?.errors?.some((error: any) => error.reason === 'EXPLICIT_PUBLICATION_REQUIRED'));
  const statusUpdate = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}`,
    adminToken, 'PUT', { status: 'published' });
  assert.equal(statusUpdate.response.status, 200);
  const statusAfterUpdate = payloadData((await request(root, variantPath, adminToken)).json);
  assert.equal(statusAfterUpdate.documentId, variantId, 'status-bearing save must leave the document in draft until explicit Publish');

  const saveAndPublish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`,
    adminToken, 'POST', { stock: before.stock });
  assert.equal(saveAndPublish.response.status, 200, 'authorized native save-and-publish must remain supported');
  const discard = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/discard`,
    adminToken, 'POST', {});
  assert.equal(discard.response.status, 200, 'native discard must remain available for published documents');
  const unpublish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/unpublish`,
    adminToken, 'POST', {});
  assert.equal(unpublish.response.status, 200);
  const republish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`,
    adminToken, 'POST', {});
  assert.equal(republish.response.status, 200, 'native variant republish must retain its parent chain');

  const definitionBeforeUnpublish = payloadData((await request(root,
    `/content-manager/collection-types/${uid.definition}/${encodeURIComponent(definitionId)}`, adminToken)).json);
  assert.equal(definitionBeforeUnpublish.category?.documentId, categoryId, 'definition must point to its logical category');
  const visibleBeforeParentChange = await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`);
  assert.equal(visibleBeforeParentChange.response.status, 200, 'synthetic chain must be public before parent transition');
  const categoryUnpublish = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}/actions/unpublish`,
    adminToken, 'POST', {});
  assert.equal(categoryUnpublish.response.status, 200);
  const definitionAfterUnpublish = payloadData((await request(root,
    `/content-manager/collection-types/${uid.definition}/${encodeURIComponent(definitionId)}`, adminToken)).json);
  assert.equal(definitionAfterUnpublish.category?.documentId, categoryId, 'definition category anchor must survive parent unpublish');
  const hiddenDuringUnpublish = await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`);
  assert.equal(hiddenDuringUnpublish.response.status, 404);
  const categoryRepublish = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}/actions/publish`,
    adminToken, 'POST', {});
  assert.equal(categoryRepublish.response.status, 200);
  const visibleAfterParentChange = await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`);
  assert.equal(visibleAfterParentChange.response.status, 200, 'category republish must restore the existing product chain');

  const productUnpublish = await request(root, `/content-manager/collection-types/${uid.product}/${encodeURIComponent(productId)}/actions/unpublish`,
    adminToken, 'POST', {});
  assert.equal(productUnpublish.response.status, 200);
  assert.equal((await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`)).response.status, 404);
  const productRepublish = await request(root, `/content-manager/collection-types/${uid.product}/${encodeURIComponent(productId)}/actions/publish`,
    adminToken, 'POST', {});
  assert.equal(productRepublish.response.status, 200);
  assert.equal((await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`)).response.status, 200);

  const readOnlyRead = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}`, readOnlyToken);
  assert.equal(readOnlyRead.response.status, 200, 'read-only admin should retain read access in Content Manager');
  for (const [label, token] of [['read-only admin', readOnlyToken], ['authenticated end-user', endUserToken]] as const) {
    const read = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}`, token);
    if (label === 'authenticated end-user') assertDenied(read.response.status, `${label} Content Manager access`);
    for (const [method, path, body] of [
      ['POST', `/content-manager/collection-types/${uid.category}`, { name: 'SYN-RBAC-REJECT' }],
      ['PUT', `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}`, { stock: 7 }],
      ['DELETE', `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}`, undefined],
      ['POST', `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`, {}],
      ['POST', `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}/actions/unpublish`, {}],
      ['PUT', `/content-manager/collection-types/${uid.definition}/${encodeURIComponent(definitionId)}`, { required: false }],
    ] as const) {
      const mutation = await request(root, path, token, method, body);
      assertDenied(mutation.response.status, `${label} ${method} ${path}`);
    }
  }
  const finalVariant = payloadData((await request(root, variantPath, adminToken)).json);
  for (const key of ['sku', 'attributes', 'priceAmount', 'currency', 'stock', 'product']) assert.deepEqual(finalVariant[key], before[key], `${key} changed after rejected or permission-denied operations`);
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  assertApprovedSource();
  runCatalogManagementHttpAcceptance(baseUrl)
    .then(() => process.stdout.write('native Content Manager HTTP/RBAC acceptance passed; credentials not printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
