import assert from 'node:assert/strict';
import { assertApprovedSource, assertLocalOrigin, assertRunningOwnerHost } from './helpers/owner-host';

/** Owner-run V4 public HTTP contract. Requires already prepared synthetic records. */
export async function runProductCollectionsAcceptance(baseUrl: string): Promise<void> {
  const root = assertLocalOrigin(baseUrl);
  await assertRunningOwnerHost(root);
  const listedResponse = await fetch(`${root}/api/commerce/catalog/collections?limit=1&offset=0`);
  assert.equal(listedResponse.status, 200);
  const listed: any = await listedResponse.json();
  assert.equal(listed.meta.limit, 1);
  assert.equal(listed.meta.offset, 0);
  assert.equal(typeof listed.meta.hasMore, 'boolean');
  for (const item of listed.data) assert.deepEqual(Object.keys(item).sort(), ['documentId', 'name']);

  const collectionId = process.env.COMMERCE_COLLECTION_DOCUMENT_ID;
  assert.ok(collectionId, 'Set COMMERCE_COLLECTION_DOCUMENT_ID to a published synthetic collection.');
  const detail = await fetch(`${root}/api/commerce/catalog/collections/${encodeURIComponent(collectionId)}?limit=1&offset=0`);
  assert.equal(detail.status, 200);
  const body: any = await detail.json();
  assert.deepEqual(Object.keys(body.data).sort(), ['documentId', 'name', 'products']);
  assert.equal(body.data.documentId, collectionId);
  assert.ok(Array.isArray(body.data.products));
  assert.deepEqual(Object.keys(body.meta).sort(), ['hasMore', 'limit', 'offset']);
  for (const product of body.data.products) {
    assert.deepEqual(Object.keys(product).sort(), ['attributes', 'category', 'documentId', 'name', 'variants']);
    assert.equal(JSON.stringify(product).includes('collectionMembershipIds'), false);
  }

  const hiddenId = process.env.COMMERCE_HIDDEN_COLLECTION_DOCUMENT_ID;
  assert.ok(hiddenId, 'Set COMMERCE_HIDDEN_COLLECTION_DOCUMENT_ID to an unpublished or unknown synthetic identity.');
  const unavailable = await Promise.all([collectionId, hiddenId].map((id) => fetch(`${root}/api/commerce/catalog/collections/${encodeURIComponent(id)}`)));
  assert.equal(unavailable[0].status, 200);
  assert.equal(unavailable[1].status, 404);
  const unknown = await fetch(`${root}/api/commerce/catalog/collections/definitely-unknown`);
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), await unavailable[1].json());
  for (const query of ['?limit=0', '?limit=1&limit=2', '?status=draft', '?offset=1.5', '?populate=*']) {
    const badResponse: globalThis.Response = await fetch(`${root}/api/commerce/catalog/collections/${encodeURIComponent(collectionId)}${query}`);
    assert.equal(badResponse.status, 400);
  }
  const oldProducts = await fetch(`${root}/api/commerce/catalog/products?limit=1&offset=0`);
  assert.equal(oldProducts.status, 200);
}

if (require.main === module) {
  const baseUrl = process.env.COMMERCE_BASE_URL;
  if (!baseUrl) throw new Error('Set COMMERCE_BASE_URL to the disposable Owner host origin.');
  assertApprovedSource();
  runProductCollectionsAcceptance(baseUrl)
    .then(() => process.stdout.write('product collections V4 HTTP acceptance passed; no credentials printed\n'))
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : 'acceptance failed'}\n`); process.exitCode = 1; });
}
