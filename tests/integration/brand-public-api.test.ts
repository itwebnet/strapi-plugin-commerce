import assert from 'node:assert/strict';
import { assertRunningOwnerHost } from './helpers/owner-host';

async function get(baseUrl: string, path: string): Promise<{ response: Response; body: any }> {
  const response = await fetch(`${baseUrl}${path}`, { headers: { accept: 'application/json' } });
  return { response, body: await response.json() };
}

/** Owner-run public API and cross-route regression. Requires prepared synthetic catalog records. */
export async function runBrandPublicApiAcceptance(baseUrl: string): Promise<void> {
  await assertRunningOwnerHost(baseUrl, 'feature/008-commerce-brands');
  const publishedBrand = process.env.COMMERCE_BRAND_DOCUMENT_ID;
  const unpublishedBrand = process.env.COMMERCE_UNPUBLISHED_BRAND_DOCUMENT_ID;
  const brandedProduct = process.env.COMMERCE_BRANDED_PRODUCT_DOCUMENT_ID;
  const unbrandedProduct = process.env.COMMERCE_UNBRANDED_PRODUCT_DOCUMENT_ID;
  assert.ok(publishedBrand && unpublishedBrand && brandedProduct && unbrandedProduct, 'Set the configured synthetic Brand and Product document IDs.');

  const list = await get(baseUrl, '/api/commerce/catalog/brands?limit=1&offset=0');
  assert.equal(list.response.status, 200);
  assert.equal(list.body.meta.limit, 1);
  assert.equal(typeof list.body.meta.hasMore, 'boolean');
  assert.ok(list.body.data.every((brand: any) => brand.documentId !== unpublishedBrand));
  const detail = await get(baseUrl, `/api/commerce/catalog/brands/${encodeURIComponent(publishedBrand)}`);
  assert.equal(detail.response.status, 200);
  const brandProducts = await get(baseUrl, `/api/commerce/catalog/brands/${encodeURIComponent(publishedBrand)}/products?limit=100&offset=0`);
  assert.equal(brandProducts.response.status, 200);
  assert.ok(brandProducts.body.data.some((product: any) => product.documentId === brandedProduct));
  const product = await get(baseUrl, `/api/commerce/catalog/products/${encodeURIComponent(brandedProduct)}`);
  assert.equal(product.response.status, 200);
  assert.equal(product.body.data.brand.documentId, publishedBrand);
  const unbranded = await get(baseUrl, `/api/commerce/catalog/products/${encodeURIComponent(unbrandedProduct)}`);
  assert.equal(unbranded.response.status, 200);
  assert.equal(Object.hasOwn(unbranded.body.data, 'brand'), false);
  for (const path of ['/products?populate=*', '/brands?status=draft', '/brands?limit=0']) {
    const invalid = await get(baseUrl, `/api/commerce/catalog${path}`);
    assert.equal(invalid.response.status, 400);
  }
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the guarded disposable Owner host origin.');
  runBrandPublicApiAcceptance(baseUrl)
    .then(() => process.stdout.write('brand public API acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
