import assert from 'node:assert/strict';
import { assertApprovedSource, assertLocalOrigin } from './helpers/owner-host';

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

function nativeErrorPath(value: unknown): string {
  return Array.isArray(value) ? value.join('.') : String(value ?? '');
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

  const root = assertLocalOrigin(baseUrl);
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
  assert.ok(Array.isArray(errors) && errors.some((error: any) => nativeErrorPath(error.path) === 'priceAmount' && error.reason === 'INVALID_PRICE'));
  assert.ok(errors.some((error: any) => nativeErrorPath(error.path) === 'stock' && error.reason === 'INVALID_STOCK'));
  const after = payloadData((await request(root, variantPath, adminToken)).json);
  for (const key of ['sku', 'attributes', 'priceAmount', 'currency', 'stock', 'product']) assert.deepEqual(after[key], before[key], `${key} changed after rejected save`);

  const duplicateClone = await request(root, `/content-manager/collection-types/${uid.variant}/clone/${encodeURIComponent(variantId)}`,
    adminToken, 'POST', {});
  assert.equal(duplicateClone.response.status, 400, 'cloning a variant must reject the duplicate logical SKU');
  assert.ok(duplicateClone.json?.error?.details?.errors?.some((error: any) => nativeErrorPath(error.path) === 'sku' && error.reason === 'SKU_CONFLICT'));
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
    assert.ok(published.response.status === 404 ||
      (published.response.status === 200 && !payloadData(published.json)?.documentId), `category ${id} was partially published`);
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

  // Ordinary native Content Manager create forces draft irrespective of a
  // supplied status field. Direct Document Service published-status create
  // is tested separately by the initialized-host harness.
  const ordinaryCreate = await request(root, `/content-manager/collection-types/${uid.variant}`, adminToken, 'POST', {
    product: { connect: [{ documentId: productId }] }, sku: `SYN-STATUS-${Date.now()}`, status: 'published',
  });
  assert.equal(ordinaryCreate.response.status, 201);
  const createdId = payloadData(ordinaryCreate.json).documentId;
  assert.ok(createdId);
  const createdPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(createdId)}`;
  assert.equal((await request(root, `${createdPath}?status=draft`, adminToken)).response.status, 200);
  const createdPublished = await request(root, `${createdPath}?status=published`, adminToken);
  assert.ok(createdPublished.response.status === 404 ||
    (createdPublished.response.status === 200 && !payloadData(createdPublished.json)?.documentId));
  assert.equal((await request(root, createdPath, adminToken, 'DELETE')).response.status, 200);

  const changedStock = before.stock === 0 ? 1 : 0;
  const publishedVariantPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}?status=published`;
  const publishedBefore = await request(root, publishedVariantPath, adminToken);
  assert.equal(publishedBefore.response.status, 200);
  assert.equal(payloadData(publishedBefore.json).documentId, variantId);
  const publishedStock = payloadData(publishedBefore.json).stock;
  const statusUpdate = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}`,
    adminToken, 'PUT', { status: 'published', stock: changedStock });
  assert.equal(statusUpdate.response.status, 200);
  const statusAfterUpdate = payloadData((await request(root, variantPath, adminToken)).json);
  assert.equal(statusAfterUpdate.stock, changedStock);
  assert.equal(payloadData((await request(root, publishedVariantPath, adminToken)).json).stock, publishedStock,
    'ordinary status-bearing save must not alter the published snapshot');

  const saveAndPublish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`,
    adminToken, 'POST', { stock: before.stock });
  assert.equal(saveAndPublish.response.status, 200, 'authorized native save-and-publish must remain supported');
  // Exercise an actual concurrent HTTP read/write boundary and exact decimal
  // round trip. Every read must observe either complete committed snapshot.
  const publicPath = `/api/commerce/catalog/products/${encodeURIComponent(productId)}`;
  const variantFrom = (body: any) => body?.data?.variants?.find((item: any) => item.documentId === variantId);
  const oldPublic = await request(root, publicPath);
  assert.equal(oldPublic.response.status, 200);
  const oldVariant = variantFrom(oldPublic.json);
  assert.ok(oldVariant, 'selected synthetic variant must be published under the configured product');
  const largePrice = '9007199254740993.01';
  const nativePublishPath = `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`;
  const [write, ...reads] = await Promise.all([
    request(root, nativePublishPath, adminToken, 'POST', { priceAmount: largePrice, stock: 0 }),
    ...Array.from({ length: 5 }, () => request(root, publicPath)),
  ]);
  assert.equal(write.response.status, 200);
  for (const read of reads) {
    assert.equal(read.response.status, 200);
    const value = variantFrom(read.json);
    assert.ok(value);
    const old = value.price.amount === oldVariant.price.amount && value.stock === oldVariant.stock;
    const updated = value.price.amount === largePrice && value.stock === 0;
    assert.ok(old || updated, 'public response mixed two committed snapshots');
  }
  const exact = variantFrom((await request(root, publicPath)).json);
  assert.equal(exact.price.amount, largePrice);
  assert.equal(exact.stock, 0);
  assert.equal(exact.availability, 'unavailable');
  assert.equal((await request(root, nativePublishPath, adminToken, 'POST', {
    priceAmount: before.priceAmount, stock: before.stock,
  })).response.status, 200);

  const discard = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/discard`,
    adminToken, 'POST', {});
  assert.equal(discard.response.status, 200, 'native discard must remain available for published documents');
  const unpublish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/unpublish`,
    adminToken, 'POST', {});
  assert.equal(unpublish.response.status, 200);
  const republish = await request(root, `/content-manager/collection-types/${uid.variant}/${encodeURIComponent(variantId)}/actions/publish`,
    adminToken, 'POST', {});
  assert.equal(republish.response.status, 200, 'native variant republish must retain its parent chain');

  // Native Content Manager detail represents relations as counts; the
  // dedicated existing-relations endpoint exposes the linked draft row.
  const definitionRelationPath = `/content-manager/relations/${uid.definition}/${encodeURIComponent(definitionId)}/category?page=1&pageSize=5`;
  const assertDefinitionAnchor = async (label: string): Promise<void> => {
    const relation = await request(root, definitionRelationPath, adminToken);
    assert.equal(relation.response.status, 200, label);
    assert.ok(Array.isArray(relation.json?.results), label);
    assert.equal(relation.json.pagination?.total, 1, label);
    assert.equal(relation.json.results.length, 1, label);
    assert.equal(relation.json.results[0].documentId, categoryId, label);
    assert.equal(relation.json.results[0].publishedAt, null, label);
  };
  await assertDefinitionAnchor('definition must point to its logical category draft');
  const visibleBeforeParentChange = await request(root, `/api/commerce/catalog/products/${encodeURIComponent(productId)}`);
  assert.equal(visibleBeforeParentChange.response.status, 200, 'synthetic chain must be public before parent transition');
  const categoryUnpublish = await request(root, `/content-manager/collection-types/${uid.category}/${encodeURIComponent(categoryId)}/actions/unpublish`,
    adminToken, 'POST', {});
  assert.equal(categoryUnpublish.response.status, 200);
  await assertDefinitionAnchor('definition category draft anchor must survive parent unpublish');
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
  for (const key of ['sku', 'attributes', 'priceAmount', 'currency', 'stock']) assert.deepEqual(finalVariant[key], before[key], `${key} changed after rejected or permission-denied operations`);
  assert.equal(variantFrom((await request(root, publicPath)).json)?.documentId, variantId, 'native parent transitions must retain the selected product/variant association');
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  assertApprovedSource();
  runCatalogManagementHttpAcceptance(baseUrl)
    .then(() => process.stdout.write('native Content Manager HTTP/RBAC acceptance passed; credentials not printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
