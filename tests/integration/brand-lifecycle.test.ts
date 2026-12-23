import assert from 'node:assert/strict';
import { assertRunningOwnerHost } from './helpers/owner-host';

async function get(baseUrl: string, path: string): Promise<{ response: Response; body: any }> {
  const response = await fetch(`${baseUrl}${path}`, { headers: { accept: 'application/json' } });
  return { response, body: await response.json() };
}

/** Owner-run post-transition checks. Prepare the IDs in their named states through native Content Manager. */
export async function runBrandLifecycleAcceptance(baseUrl: string): Promise<void> {
  await assertRunningOwnerHost(baseUrl, 'feature/008-commerce-brands');
  const publishedBrand = process.env.COMMERCE_BRAND_DOCUMENT_ID;
  const unpublishedBrand = process.env.COMMERCE_UNPUBLISHED_BRAND_DOCUMENT_ID;
  const keepProduct = process.env.COMMERCE_KEEP_PRODUCT_DOCUMENT_ID;
  const hideProduct = process.env.COMMERCE_HIDE_PRODUCT_DOCUMENT_ID;
  const detachedProduct = process.env.COMMERCE_DETACHED_PRODUCT_DOCUMENT_ID;
  assert.ok(publishedBrand && unpublishedBrand && keepProduct && hideProduct && detachedProduct,
    'Set synthetic published/unpublished Brand and Keep/Hide/Detach Product document IDs.');

  const published = await get(baseUrl, `/api/commerce/catalog/brands/${encodeURIComponent(publishedBrand)}`);
  assert.equal(published.response.status, 200);
  const keep = await get(baseUrl, `/api/commerce/catalog/products/${encodeURIComponent(keepProduct)}`);
  assert.equal(keep.response.status, 200, 'Keep Product remains otherwise eligible after Brand unpublish');
  assert.equal(Object.hasOwn(keep.body.data, 'brand'), false, 'unpublished Keep Brand is not projected');
  const hide = await get(baseUrl, `/api/commerce/catalog/products/${encodeURIComponent(hideProduct)}`);
  assert.equal(hide.response.status, 404, 'unpublished Hide Brand suppresses associated Product');
  const detached = await get(baseUrl, `/api/commerce/catalog/products/${encodeURIComponent(detachedProduct)}`);
  assert.equal(detached.response.status, 200, 'Detach preserves the Product publication and eligibility');
  assert.equal(Object.hasOwn(detached.body.data, 'brand'), false, 'detached Product has no public Brand');
  const hiddenBrand = await get(baseUrl, `/api/commerce/catalog/brands/${encodeURIComponent(unpublishedBrand)}`);
  assert.equal(hiddenBrand.response.status, 404);
  const unknown = await get(baseUrl, '/api/commerce/catalog/brands/not-a-brand');
  assert.deepEqual(hiddenBrand.body, unknown.body, 'unpublished and unknown Brand responses must be indistinguishable');
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the guarded disposable Owner host origin.');
  runBrandLifecycleAcceptance(baseUrl)
    .then(() => process.stdout.write('brand lifecycle acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
