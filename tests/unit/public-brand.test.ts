import assert from 'node:assert/strict';
import test from 'node:test';
import { projectProduct, readPublicCatalog } from '../../server/src/services/public-catalog';
import { UIDS } from '../../server/src/uids';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';

test('Product DTO includes only a supplied public Brand allowlist and omits the private logical snapshot', () => {
  const product = { ...apparelProduct, brandDocumentId: 'private-id', brand: {
    documentId: 'brand-a', name: 'North', slug: 'north', description: 'Public', secret: 'private',
  } } as any;
  const dto = projectProduct(product, definitions) as any;
  assert.deepEqual(dto.brand, { documentId: 'brand-a', name: 'North', slug: 'north', logo: null, description: 'Public' });
  assert.equal('brandDocumentId' in dto, false);
  assert.equal(projectProduct({ ...apparelProduct, brandDocumentId: null } as any, definitions)?.brand, undefined);
});

test('public Brand list/detail and Brand products expose published rows and share Product eligibility', async () => {
  const category = { ...apparelCategory, id: 1, publishedAt: 'now', parentDocumentId: null, sortOrder: 0 };
  const brand = { documentId: 'brand-a', name: 'North', slug: 'north', description: 'Published', publishedAt: 'now' };
  const product = { ...apparelProduct, id: 2, brandDocumentId: 'brand-a', category, collectionMembershipIds: ['featured'], publishedAt: 'now', variants: undefined };
  const variant = { ...apparelVariant, id: 3, product, publishedAt: 'now' };
  const hiddenBrand = { documentId: 'brand-hidden', name: 'Hidden', slug: 'hidden', unpublishBehavior: 'hide-products', publishedAt: null };
  const hiddenProduct = { ...apparelProduct, documentId: 'a-hidden', id: 4, brandDocumentId: 'brand-hidden', category, collectionMembershipIds: ['featured'], publishedAt: 'now', variants: undefined };
  const hiddenVariant = { ...apparelVariant, documentId: 'v-hidden', id: 5, product: hiddenProduct, publishedAt: 'now' };
  const rows: Record<string, any[]> = {
    [UIDS.definition]: definitions.map((item) => ({ ...item, category: { documentId: item.categoryId } })),
    [UIDS.category]: [category],
    [UIDS.collection]: [{ documentId: 'featured', name: 'Featured', slug: 'featured', publishedAt: 'now' }],
    [UIDS.product]: [product, hiddenProduct],
    [UIDS.variant]: [variant, hiddenVariant],
    [UIDS.brand]: [brand, hiddenBrand],
  };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx: {
      raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined,
    } }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async ({ status }: any) => rows[uid].filter((row) => status === undefined || Boolean(row.publishedAt) === (status === 'published')),
      findOne: async ({ documentId, status }: any) => rows[uid].find((row) => row.documentId === documentId &&
        (status === undefined || Boolean(row.publishedAt) === (status === 'published'))) }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])),
    config: { get: () => ({ provider: 'local' }) }, plugin: () => ({ provider: { isPrivate: () => false } }),
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  assert.deepEqual((await readPublicCatalog(strapi, 'brands', { limit: 25, offset: 0 })).data.map((row: any) => row.documentId), ['brand-a']);
  assert.equal((await readPublicCatalog(strapi, 'brand', { documentId: 'brand-hidden' })), undefined);
  const products = await readPublicCatalog(strapi, 'brandProducts', { documentId: 'brand-a', limit: 25, offset: 0 });
  assert.deepEqual(products.data.map((row: any) => row.documentId), [product.documentId]);
  const allProducts = await readPublicCatalog(strapi, 'products', { limit: 25, offset: 0 });
  assert.deepEqual(allProducts.data.map((row: any) => row.documentId), [product.documentId]);
  const firstProduct = await readPublicCatalog(strapi, 'products', { limit: 1, offset: 0 });
  assert.deepEqual(firstProduct.data.map((row: any) => row.documentId), [product.documentId], 'Hide filtering precedes pagination');
  const categoryProducts = await readPublicCatalog(strapi, 'categoryProducts', { documentId: category.documentId, limit: 25, offset: 0 });
  assert.deepEqual(categoryProducts.data.map((row: any) => row.documentId), [product.documentId]);
  const collection = await readPublicCatalog(strapi, 'collection', { documentId: 'featured', limit: 25, offset: 0 });
  assert.deepEqual(collection.data.products.map((row: any) => row.documentId), [product.documentId]);

  // A populated native draft relation must not survive the public projection,
  // even if the native sanitizer returns it.
  hiddenBrand.unpublishBehavior = 'keep-products-visible';
  Object.assign(hiddenProduct, { brand: hiddenBrand });
  const kept = await readPublicCatalog(strapi, 'product', { documentId: hiddenProduct.documentId });
  assert.equal(kept.documentId, hiddenProduct.documentId);
  assert.equal(Object.hasOwn(kept, 'brand'), false);
  assert.equal((await readPublicCatalog(strapi, 'products', {})).data.length, 2);
  assert.equal((await readPublicCatalog(strapi, 'categoryProducts', { documentId: category.documentId })).data.length, 2);
  assert.equal((await readPublicCatalog(strapi, 'collection', { documentId: 'featured' })).data.products.length, 2);
  assert.equal((await readPublicCatalog(strapi, 'brandProducts', { documentId: brand.documentId })).data.length, 1);
  assert.equal(await readPublicCatalog(strapi, 'brandProducts', { documentId: hiddenBrand.documentId }), undefined);

  hiddenBrand.unpublishBehavior = 'invalid';
  await assert.rejects(readPublicCatalog(strapi, 'product', { documentId: hiddenProduct.documentId }), /unavailable Brand/);
  Object.assign(hiddenBrand, { unpublishBehavior: null });
  await assert.rejects(readPublicCatalog(strapi, 'products', {}), /unavailable Brand/);
});
