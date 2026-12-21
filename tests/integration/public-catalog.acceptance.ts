import assert from 'node:assert/strict';
import { assertApprovedSource, assertLocalOrigin } from './helpers/owner-host';

export async function runPublicCatalogAcceptance(baseUrl: string): Promise<void> {
  const root = assertLocalOrigin(baseUrl);
  for (const path of ['/api/commerce/catalog/categories', '/api/commerce/catalog/products']) {
    const response = await fetch(`${root}${path}?limit=2&offset=0`);
    assert.equal(response.status, 200);
    const body: any = await response.json();
    assert.ok(Array.isArray(body.data) && body.data.length > 0, `synthetic fixture required at ${path}`);
    assert.equal(body.meta.limit, 2);
    assert.equal(body.meta.offset, 0);
    assert.equal(typeof body.meta.hasMore, 'boolean');
    for (const item of body.data) {
      assert.equal('id' in item, false);
      assert.equal('publishedAt' in item, false);
      assert.equal('createdBy' in item, false);
      assert.equal('updatedBy' in item, false);
      assert.equal('definitions' in item, false);
    }
  }
  const productList: any = await fetch(`${root}/api/commerce/catalog/products?limit=1&offset=0`).then((response) => response.json());
  assert.ok(productList.data.length > 0, 'public product fixture is required; detail checks must not be skipped');
  const expectedDocumentId = process.env.COMMERCE_PRODUCT_DOCUMENT_ID;
  assert.ok(expectedDocumentId, 'Set COMMERCE_PRODUCT_DOCUMENT_ID to a published synthetic product documentId.');
  let product: any;
  for (let offset = 0; ; offset += 100) {
    const listed: any = await fetch(`${root}/api/commerce/catalog/products?limit=100&offset=${offset}`).then((response) => response.json());
    product = listed.data.find((item: any) => item.documentId === expectedDocumentId);
    if (product || !listed.meta.hasMore) break;
  }
  assert.ok(product, 'configured synthetic product must be eligible and listed');
  assert.deepEqual(Object.keys(product).sort(), ['attributes', 'category', 'documentId', 'name', 'variants']);
  assert.deepEqual(Object.keys(product.category).sort(), ['attributes', 'documentId', 'name']);
  assert.ok(product.variants.length > 0);
  for (const variant of product.variants) {
    assert.deepEqual(Object.keys(variant).sort(), ['attributes', 'availability', 'documentId', 'price', 'sku', 'stock']);
    assert.deepEqual(Object.keys(variant.price).sort(), ['amount', 'currency']);
    assert.equal(typeof variant.price.amount, 'string');
  }
  const detailResponse = await fetch(`${root}/api/commerce/catalog/products/${encodeURIComponent(expectedDocumentId)}`);
  assert.equal(detailResponse.status, 200);
  const detail: any = await detailResponse.json();
  assert.deepEqual(detail.data, product);
  const hiddenId = process.env.COMMERCE_HIDDEN_PRODUCT_DOCUMENT_ID;
  assert.ok(hiddenId, 'Set COMMERCE_HIDDEN_PRODUCT_DOCUMENT_ID to a draft or unpublished synthetic product documentId.');
  const hidden = await fetch(`${root}/api/commerce/catalog/products/${encodeURIComponent(hiddenId)}`);
  assert.equal(hidden.status, 404);
  const badOffset = await fetch(`${root}/api/commerce/catalog/products?limit=1&offset=9007199254740992`);
  assert.equal(badOffset.status, 400);
  for (const query of ['?populate=*', '?fields=name', '?filters[x]=1', '?locale=en']) {
    const response = await fetch(`${root}/api/commerce/catalog/products${query}`);
    assert.equal(response.status, 400);
  }
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  assertApprovedSource();
  runPublicCatalogAcceptance(baseUrl)
    .then(() => process.stdout.write('public catalog HTTP acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
