import test from 'node:test';
import assert from 'node:assert/strict';
import { eligibleCategory, eligibleVariant, paginate, projectProduct, projectPublicMedia, readPublicCatalog } from '../../server/src/services/public-catalog';
import { UIDS } from '../../server/src/uids';
import catalogController from '../../server/src/controllers/catalog';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';

test('eligible public DTOs include only complete published-chain data and omit private fields', () => {
  const dto = projectProduct(apparelProduct, definitions)! as any;
  assert.equal(dto.category.documentId, 'cat-apparel');
  assert.equal(dto.variants[0].price.amount, '49.90');
  assert.equal(dto.variants[0].availability, 'available');
  assert.equal('id' in dto, false);
  assert.equal('publishedAt' in dto, false);
  assert.deepEqual(Object.keys(dto).sort(), ['attributes', 'category', 'documentId', 'media', 'name', 'variants']);
  assert.deepEqual(dto.media, []);
  assert.deepEqual(dto.category.media, []);
  assert.deepEqual(dto.variants[0].media, []);
  assert.equal('collections' in dto, false);
  assert.equal('collectionMembershipIds' in dto, false);
});

test('ordered public media projection omits inaccessible items and exposes only allowlisted metadata', () => {
  const media = projectPublicMedia([
    { id: 1, provider: 'local', url: '/uploads/first.webp', mime: 'image/webp', alternativeText: 'First', width: 10, height: 20 },
    { id: 2, provider: 'local', url: '/uploads/private.mp4', mime: 'video/mp4', isUrlSigned: true },
    { id: 3, provider: 'local', url: '/uploads/second.mp4', mime: 'video/mp4', caption: 'Second' },
  ], { configuredProvider: 'local', providerIsPrivate: false });
  assert.deepEqual(media, [
    { type: 'image', url: '/uploads/first.webp', mime: 'image/webp', alternativeText: 'First', caption: null, width: 10, height: 20 },
    { type: 'video', url: '/uploads/second.mp4', mime: 'video/mp4', alternativeText: null, caption: 'Second', width: null, height: null },
  ]);
  assert.deepEqual(projectPublicMedia([
    { provider: 'local', url: '/uploads/image.webp', mime: 'image/webp' },
    { provider: 'local', url: '/uploads/video.mp4', mime: 'video/mp4' },
  ], { configuredProvider: 'local', providerIsPrivate: false }, ['image']).map((item) => item.type), ['image']);
  assert.deepEqual(projectPublicMedia([{ provider: 'local', url: '/uploads/one.webp', mime: 'image/webp' }],
    { configuredProvider: 'local', providerIsPrivate: true }), []);
});

test('invalid category or missing complete variant hides the product', () => {
  assert.equal(eligibleCategory({ ...apparelCategory, attributes: {} }, definitions), false);
  assert.equal(projectProduct({ ...apparelProduct, variants: [] }, definitions), undefined);
});

test('configured lists affect public eligibility without exposing definition metadata', () => {
  const listed = definitions.map((definition) => definition.key === 'size' ? { ...definition, allowedValues: ['L'] } : definition);
  assert.equal(projectProduct(apparelProduct, listed), undefined);
  const allowed = definitions.map((definition) => definition.key === 'size' ? { ...definition, allowedValues: ['M', 'L'] } : definition);
  const dto = projectProduct(apparelProduct, allowed)! as any;
  assert.deepEqual(dto.variants[0].attributes, { size: 'M' });
  assert.equal(JSON.stringify(dto).includes('allowedValues'), false);
  assert.equal(JSON.stringify(dto).includes('displayName'), false);
});

test('zero stock remains visible as unavailable and pagination is performed over supplied eligible items', () => {
  assert.equal(eligibleVariant({ ...apparelVariant, stock: 0, product: apparelProduct }, definitions), true);
  assert.deepEqual(paginate(['a', 'b', 'c'], 1, 1), { data: ['b'], meta: { limit: 1, offset: 1, hasMore: true } });
  assert.equal(paginate(['a'], 25, 5).meta.hasMore, false);
});

test('a variant of another logical product is not projected under a caller-supplied parent', () => {
  const unrelated = { ...apparelProduct, documentId: 'other-product' };
  assert.equal(projectProduct({ ...apparelProduct, variants: [{ ...apparelVariant, product: unrelated }] }, definitions), undefined);
});

test('public reads use root published queries and actual physical parent links, sanitizing each model', async () => {
  const publishedAt = '2026-12-21T00:00:00.000Z';
  const category = { ...apparelCategory, id: 11, publishedAt, media: [{ id: 1, provider: 'local', url: '/uploads/cat.webp', mime: 'image/webp' }] };
  const draftCategory = { ...category, id: 12, publishedAt: null };
  const product = { ...apparelProduct, id: 21, publishedAt, category, variants: undefined,
    media: [{ id: 3, provider: 'local', url: '/uploads/product.webp', mime: 'image/webp' }] };
  const draftParentProduct = { ...product, id: 22, documentId: 'hidden-product', category: draftCategory };
  const draftProduct = { ...product, id: 23, publishedAt: null };
  const variant = { ...apparelVariant, id: 31, publishedAt, product,
    media: [{ id: 2, provider: 'local', url: '/uploads/variant.webp', mime: 'image/webp' }] };
  const rows: Record<string, any[]> = {
    [UIDS.definition]: definitions.map((d) => ({ ...d, category: { documentId: d.categoryId } })),
    [UIDS.category]: [category, draftCategory],
    [UIDS.product]: [product, draftParentProduct, draftProduct],
    [UIDS.variant]: [variant, { ...variant, id: 32, documentId: 'draft-variant', publishedAt: null,
      media: [{ id: 4, provider: 'local', url: '/uploads/draft-only.webp', mime: 'image/webp' }] },
      { ...variant, id: 33, documentId: 'draft-linked', product: draftProduct },
      { ...variant, id: 34, documentId: 'hidden-variant', product: draftParentProduct }],
  };
  const queries: string[] = [];
  const sanitized: string[] = [];
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async (params: any) => {
      queries.push(uid);
      if (uid !== UIDS.definition) assert.equal(params.status, 'published');
      assert.equal(params.pageSize, undefined);
      assert.equal(params.limit, undefined);
      return rows[uid];
    } }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])),
    config: { get: (key: string) => key === 'plugin::upload' ? { provider: 'local' } : undefined },
    plugin: () => ({ provider: { isPrivate: () => false } }),
    contentAPI: { sanitize: { output: async (row: any, model: string) => { sanitized.push(model); return row; } } },
  };
  const result = await readPublicCatalog(strapi, 'products', {});
  assert.deepEqual(queries, [UIDS.definition, UIDS.category, UIDS.product, UIDS.variant]);
  assert.deepEqual(sanitized, [UIDS.category, UIDS.product, UIDS.variant]);
  assert.equal(result.data.length, 1);
  assert.deepEqual(result.data[0].variants.map((v: any) => v.documentId), [variant.documentId]);
  assert.deepEqual(result.data[0].category.media.map((item: any) => item.url), ['/uploads/cat.webp']);
  assert.deepEqual(result.data[0].media.map((item: any) => item.url), ['/uploads/product.webp']);
  assert.deepEqual(result.data[0].variants[0].media.map((item: any) => item.url), ['/uploads/variant.webp']);
  assert.equal(JSON.stringify(result).includes('draft-only'), false);
});

test('public eligibility scans beyond the Document Service default page without an arbitrary catalog cap', async () => {
  const categories = Array.from({ length: 205 }, (_, i) => ({ documentId: `cat-${String(i).padStart(3, '0')}`,
    id: i + 1, name: `Category ${i}`, attributes: {}, publishedAt: 'now' }));
  let categoryReads = 0;
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx: {
      raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined,
    } }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async (params: any) => {
      if (uid === UIDS.category) categoryReads += 1;
      assert.equal(params.page, undefined);
      assert.equal(params.limit, undefined);
      const source = uid === UIDS.category ? categories : [];
      return source;
    } }),
    contentTypes: { [UIDS.category]: UIDS.category },
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  const page = await readPublicCatalog(strapi, 'categories', { limit: 1, offset: 204 });
  assert.equal(categoryReads, 1);
  assert.equal(page.data[0].documentId, 'cat-204');
  assert.equal(page.meta.hasMore, false);
});

test('only locally validated bad query parameters expose a 400 explanation; read errors remain generic', async () => {
  const strapi = { db: { inTransaction: () => { throw Object.assign(new Error('private database detail'), { status: 400 }); } } };
  const controller = catalogController({ strapi });
  const invalid: any = { query: { limit: '1.5' } };
  await controller.listProducts(invalid);
  assert.equal(invalid.status, 400);
  const failed: any = { query: {} };
  await controller.listProducts(failed);
  assert.equal(failed.status, 503);
  assert.equal(failed.body.error.message, 'Catalog is unavailable.');
});
