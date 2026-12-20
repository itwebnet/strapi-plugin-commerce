import assert from 'node:assert/strict';

export async function runPublicCatalogAcceptance(baseUrl: string): Promise<void> {
  const root = baseUrl.replace(/\/$/, '');
  for (const path of ['/api/commerce/catalog/categories', '/api/commerce/catalog/products']) {
    const response = await fetch(`${root}${path}?limit=2&offset=0`);
    assert.equal(response.status, 200);
    const body: any = await response.json();
    assert.ok(Array.isArray(body.data));
    assert.equal(body.meta.limit, 2);
    assert.equal(body.meta.offset, 0);
    assert.equal(typeof body.meta.hasMore, 'boolean');
    for (const item of body.data) assert.equal('id' in item, false);
  }
  const productList: any = await fetch(`${root}/api/commerce/catalog/products?limit=1&offset=0`).then((response) => response.json());
  if (productList.data.length) {
    const detailResponse = await fetch(`${root}/api/commerce/catalog/products/${encodeURIComponent(productList.data[0].documentId)}`);
    assert.equal(detailResponse.status, 200);
    const detail: any = await detailResponse.json();
    assert.equal(detail.data.documentId, productList.data[0].documentId);
    assert.ok(Array.isArray(detail.data.variants) && detail.data.variants.length > 0);
  }
  for (const query of ['?populate=*', '?fields=name', '?filters[x]=1', '?locale=en']) {
    const response = await fetch(`${root}/api/commerce/catalog/products${query}`);
    assert.equal(response.status, 400);
  }
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  runPublicCatalogAcceptance(baseUrl).then(() => process.stdout.write('public catalog HTTP acceptance passed\n'));
}
