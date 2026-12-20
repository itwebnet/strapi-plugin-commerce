import assert from 'node:assert/strict';

export async function runCatalogManagementHttpAcceptance(baseUrl: string): Promise<void> {
  const root = baseUrl.replace(/\/$/, '');
  const categories = await fetch(`${root}/api/commerce/catalog/categories`);
  assert.equal(categories.status, 200);
  const body: any = await categories.json();
  assert.ok(Array.isArray(body.data));
  assert.equal(typeof body.meta?.hasMore, 'boolean');
  const invalidQuery = await fetch(`${root}/api/commerce/catalog/products?status=draft`);
  assert.equal(invalidQuery.status, 400);
  const hidden = await fetch(`${root}/api/commerce/catalog/products/not-a-public-document`);
  assert.equal(hidden.status, 404);
  const genericRead = await fetch(`${root}/api/categories`);
  assert.ok([401, 403, 404].includes(genericRead.status), `unexpected generic CRUD response ${genericRead.status}`);
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  runCatalogManagementHttpAcceptance(baseUrl).then(() => process.stdout.write('catalog management HTTP acceptance passed\n'));
}
