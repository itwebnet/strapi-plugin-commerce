import assert from 'node:assert/strict';
import { assertRunningOwnerHost } from './helpers/owner-host';

const brandUid = 'plugin::commerce.brand';
const productUid = 'plugin::commerce.product';

async function get(baseUrl: string, path: string, token?: string): Promise<{ response: Response; body: any }> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, { headers });
  return { response, body: await response.json() };
}

/** Owner-run native Content Manager/RBAC characterization. Requires pre-created synthetic records. */
export async function runBrandAdministrationAcceptance(baseUrl: string): Promise<void> {
  await assertRunningOwnerHost(baseUrl, 'feature/008-commerce-brands');
  const adminToken = process.env.COMMERCE_ADMIN_TOKEN;
  const readOnlyToken = process.env.COMMERCE_READONLY_ADMIN_TOKEN;
  const brandId = process.env.COMMERCE_BRAND_DOCUMENT_ID;
  const productId = process.env.COMMERCE_BRANDED_PRODUCT_DOCUMENT_ID;
  assert.ok(adminToken && readOnlyToken, 'Set synthetic full-admin and read-only admin tokens using the project secret procedure.');
  assert.ok(brandId && productId, 'Set published synthetic Brand and Product document IDs.');

  const brandPath = `/content-manager/collection-types/${brandUid}/${encodeURIComponent(brandId)}?status=draft`;
  const brand = await get(baseUrl, brandPath, adminToken);
  assert.equal(brand.response.status, 200);
  assert.equal(brand.body.data.documentId, brandId);
  for (const field of ['name', 'slug', 'unpublishBehavior']) assert.ok(Object.hasOwn(brand.body.data, field));

  const productPath = `/content-manager/collection-types/${productUid}/${encodeURIComponent(productId)}?status=draft`;
  const product = await get(baseUrl, productPath, adminToken);
  assert.equal(product.response.status, 200);
  assert.ok(!Object.hasOwn(product.body.data, 'brandDocumentId'), 'private logical Brand snapshot must not be editable/readable in Content Manager output');
  const relation = await get(baseUrl, `/content-manager/relations/${productUid}/${encodeURIComponent(productId)}/brand`, adminToken);
  assert.equal(relation.response.status, 200, 'native Product Brand selector must be available to an authorized administrator');

  const denied = await fetch(`${baseUrl}/content-manager/collection-types/${brandUid}`, {
    method: 'POST', headers: { authorization: `Bearer ${readOnlyToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'SYN-RBAC-DENIED', slug: 'syn-rbac-denied' }),
  });
  assert.ok(denied.status === 401 || denied.status === 403, `read-only admin Brand create returned ${denied.status}`);
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the guarded disposable Owner host origin.');
  runBrandAdministrationAcceptance(baseUrl)
    .then(() => process.stdout.write('brand administration acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
