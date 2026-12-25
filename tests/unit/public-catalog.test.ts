import test from 'node:test';
import assert from 'node:assert/strict';
import { eligibleCategory, eligibleCategoryChain, eligibleVariant, paginate, projectCategoryTree, projectProduct, projectPublicMedia, readPublicCatalog } from '../../server/src/services/public-catalog';
import { UIDS } from '../../server/src/uids';
import catalogController from '../../server/src/controllers/catalog';
import catalogRoutes from '../../server/src/routes/catalog';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';

test('eligible public DTOs include only complete published-chain data and omit private fields', () => {
  const dto = projectProduct({ ...apparelProduct, slug: 'synthetic-shirt' } as any, definitions)! as any;
  assert.equal(dto.category.documentId, 'cat-apparel');
  assert.equal(dto.slug, 'synthetic-shirt');
  assert.equal(dto.variants[0].price.amount, '49.90');
  assert.equal(dto.variants[0].availability, 'available');
  assert.equal('id' in dto, false);
  assert.equal('publishedAt' in dto, false);
  assert.deepEqual(Object.keys(dto).sort(), ['attributes', 'category', 'documentId', 'media', 'name', 'slug', 'variants']);
  assert.deepEqual(dto.media, []);
  assert.deepEqual(dto.category.media, []);
  assert.deepEqual(dto.variants[0].media, []);
  assert.equal('collections' in dto, false);
  assert.equal('collectionMembershipIds' in dto, false);
});

test('Product current and historical slug routes resolve the current eligible DTO and canonical slug', async () => {
  const category = { ...apparelCategory, id: 11, publishedAt: 'now' };
  const product = { ...apparelProduct, id: 21, slug: 'current-shirt', publishedAt: 'now', category,
    brandDocumentId: null, variants: undefined };
  const variant = { ...apparelVariant, id: 31, publishedAt: 'now', product };
  let reservationLookups = 0;
  const requestedKeys: string[] = [];
  let ownerAvailable = true;
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: {
      inTransaction: () => false,
      transaction: async (callback: any) => callback({ trx }),
      savepoint: async (callback: any) => callback(),
      query: () => ({ findOne: async ({ where }: any) => {
        reservationLookups += 1;
        assert.equal(where.entityType, 'product');
        requestedKeys.push(where.slugKey);
        return ownerAvailable ? { ownerDocumentId: 'prod-shirt' } : undefined;
      } }),
    },
    documents: (uid: string) => ({ findMany: async ({ status }: any) => {
      if (uid === UIDS.brand) return [];
      if (uid === UIDS.category) return status === 'published' ? [category] : [];
      if (uid === UIDS.product) return status === 'published' ? [product] : [];
      if (uid === UIDS.variant) return status === 'published' ? [variant] : [];
      if (uid === UIDS.definition) return definitions.map((definition) => ({ ...definition, category: { documentId: definition.categoryId } }));
      return [];
    } }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])),
    config: { get: () => ({ provider: 'local' }) },
    plugin: () => ({ provider: { isPrivate: () => false } }),
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  const oldSlugDto = await readPublicCatalog(strapi, 'productBySlug' as any, { slug: 'old-shirt' });
  assert.equal(oldSlugDto.documentId, 'prod-shirt');
  assert.equal(oldSlugDto.slug, 'current-shirt');
  assert.equal(reservationLookups, 1);
  const currentSlugDto = await readPublicCatalog(strapi, 'productBySlug', { slug: 'current-shirt' });
  assert.equal(currentSlugDto.documentId, 'prod-shirt');
  assert.equal(currentSlugDto.slug, 'current-shirt');
  assert.deepEqual(requestedKeys, ['old-shirt', 'current-shirt']);

  const routes = (catalogRoutes as any)['content-api'].routes;
  const route = routes.find((item: any) => item.path === '/catalog/products/by-slug/:slug');
  const documentRouteIndex = routes.findIndex((item: any) => item.path === '/catalog/products/:documentId');
  const slugRouteIndex = routes.indexOf(route);
  assert.equal(route.handler, 'catalog.getProductBySlug');
  assert.ok(slugRouteIndex < documentRouteIndex);

  const controller = catalogController({ strapi });
  const missing: any = { params: { slug: 'old-shirt' }, query: {} };
  await (controller as any).getProductBySlug(missing);
  assert.equal(missing.body.data.slug, 'current-shirt');
  ownerAvailable = false;
  const unavailable: any = { params: { slug: 'unavailable-shirt' }, query: {} };
  await (controller as any).getProductBySlug(unavailable);
  assert.equal(unavailable.status, 404);
  assert.equal(unavailable.body.error.name, 'NotFoundError');
});

test('Product by-slug controller applies generic 400, 404, and 503 responses and rejects queries', async () => {
  const controller = catalogController({ strapi: {} });
  const malformed: any = { params: { slug: 'bad slug' }, query: {} };
  await (controller as any).getProductBySlug(malformed);
  assert.equal(malformed.status, 400);

  const query: any = { params: { slug: 'valid-slug' }, query: { include: 'draft' } };
  await (controller as any).getProductBySlug(query);
  assert.equal(query.status, 400);
  assert.equal(query.body.error.message, 'Query parameters are not supported.');

  const unavailable = catalogController({ strapi: { db: { inTransaction: () => { throw new Error('private database detail'); } } } });
  const failed: any = { params: { slug: 'valid-slug' }, query: {} };
  await (unavailable as any).getProductBySlug(failed);
  assert.equal(failed.status, 503);
  assert.equal(failed.body.error.message, 'Catalog is unavailable.');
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

test('public tree follows parent snapshots and stable sibling ordering, while hidden ancestors hide descendants', () => {
  const parent = { documentId: 'parent', name: 'Parent', slug: 'parent', parentDocumentId: null, sortOrder: 0, attributes: {}, publishedAt: 'now' };
  const child = { documentId: 'child', name: 'Child', slug: 'child', parentDocumentId: 'parent', sortOrder: 0, attributes: {}, publishedAt: 'now' };
  const other = { documentId: 'other', name: 'Other', slug: 'other', parentDocumentId: null, sortOrder: 0, attributes: {}, publishedAt: 'now' };
  const all = new Map([parent, child, other].map((row) => [row.documentId, row]));
  assert.equal(eligibleCategoryChain(child, all, definitions), true);
  assert.equal(eligibleCategoryChain(child, new Map([[child.documentId, child]]), definitions), false);
  const tree = projectCategoryTree([other, child, parent]);
  assert.deepEqual(tree.map((node) => node.category.documentId), ['other', 'parent']);
  assert.deepEqual(tree[1].children.map((node: any) => node.category.documentId), ['child']);
  assert.deepEqual(Object.keys(tree[1].category).sort(), ['attributes', 'documentId', 'media', 'name', 'slug']);
});

test('new category reads return nested/detail/direct products and apply ancestor filtering before pagination', async () => {
  const parent = { ...apparelCategory, documentId: 'parent', id: 41, parentDocumentId: null, sortOrder: 0, publishedAt: 'now', attributes: {} };
  const child = { ...apparelCategory, documentId: 'child', id: 42, name: 'Child', parentDocumentId: 'parent', sortOrder: 0, publishedAt: 'now', attributes: {} };
  const sibling = { ...apparelCategory, documentId: 'sibling', id: 43, name: 'Sibling', parentDocumentId: 'parent', sortOrder: 1, publishedAt: 'now', attributes: {} };
  const p1 = { ...apparelProduct, documentId: 'p1', id: 51, category: child, attributes: {}, collectionMembershipIds: ['featured'], publishedAt: 'now', variants: undefined };
  const p2 = { ...apparelProduct, documentId: 'p2', id: 52, category: child, attributes: {}, collectionMembershipIds: ['featured'], publishedAt: 'now', variants: undefined };
  const variant1 = { ...apparelVariant, documentId: 'v1', id: 61, product: p1, attributes: {}, publishedAt: 'now' };
  const variant2 = { ...apparelVariant, documentId: 'v2', id: 62, product: p2, attributes: {}, publishedAt: 'now' };
  const rows: Record<string, any[]> = {
    [UIDS.brand]: [],
    [UIDS.definition]: definitions.map((d) => ({ ...d, category: { documentId: d.categoryId } })),
    [UIDS.category]: [parent, child, sibling],
    [UIDS.product]: [p1, p2],
    [UIDS.variant]: [variant1, variant2],
    [UIDS.collection]: [{ documentId: 'featured', name: 'Featured', slug: 'featured', publishedAt: 'now' }],
  };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx: {
      raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined,
    } }), savepoint: async (cb: any) => cb() },
    documents: (uid: string) => ({ findMany: async () => rows[uid] ?? [] }),
    contentTypes: Object.fromEntries(Object.values(UIDS).map((uid) => [uid, uid])),
    config: { get: () => ({ provider: 'local' }) }, plugin: () => ({ provider: { isPrivate: () => false } }),
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  const tree = await readPublicCatalog(strapi, 'categoriesTree', {});
  assert.deepEqual(tree.data.map((node: any) => node.category.documentId), ['parent']);
  assert.deepEqual(tree.data[0].children.map((node: any) => node.category.documentId), ['child', 'sibling']);
  const detail = await readPublicCatalog(strapi, 'category', { documentId: 'parent' });
  assert.deepEqual(detail.children.map((category: any) => category.documentId), ['child', 'sibling']);
  assert.deepEqual(Object.keys(detail.category).sort(), ['attributes', 'documentId', 'media', 'name', 'slug']);
  const directPage = await readPublicCatalog(strapi, 'categoryProducts', { documentId: 'child', limit: 1, offset: 1 });
  assert.deepEqual(directPage.data.map((product: any) => product.documentId), ['p2']);
  assert.equal(directPage.data[0].slug, p2.slug);
  assert.equal(directPage.meta.hasMore, false);
  const collectionPage = await readPublicCatalog(strapi, 'collection', { documentId: 'featured', limit: 1, offset: 0 });
  assert.equal(collectionPage.data.slug, 'featured');
  assert.deepEqual(collectionPage.data.products.map((product: any) => product.documentId), ['p1']);
  assert.equal(collectionPage.data.products[0].slug, p1.slug);
  assert.equal(collectionPage.meta.hasMore, true);

  // The published child points to a parent that is absent from the published read set.
  rows[UIDS.category] = [{ ...child, parentDocumentId: 'unpublished-parent' }];
  // Sanitization may remove internal hierarchy fields; it must not promote a hidden child to root.
  strapi.contentAPI.sanitize.output = async (row: any) => {
    const { parentDocumentId, sortOrder, publishedAt, ...output } = row;
    return output;
  };
  const hiddenTree = await readPublicCatalog(strapi, 'categoriesTree', {});
  assert.deepEqual(hiddenTree.data, []);
  assert.deepEqual((await readPublicCatalog(strapi, 'products', { limit: 1, offset: 0 })).data, []);
  assert.equal(await readPublicCatalog(strapi, 'category', { documentId: 'child' }), undefined);
  const hiddenCollectionPage = await readPublicCatalog(strapi, 'collection', { documentId: 'featured', limit: 1, offset: 0 });
  assert.deepEqual(hiddenCollectionPage.data.products, []);
  assert.equal(hiddenCollectionPage.meta.hasMore, false);
});

test('historical Brand slug resolves the current public projection under the same read transaction', async () => {
  let transactionCount = 0;
  let lockCount = 0;
  let reservationLookupCount = 0;
  let lookupOwner: any = { ownerDocumentId: 'brand-a' };
  const trx = { raw: async (sql: string) => {
    if (sql.startsWith('SHOW')) return { rows: [{ transaction_isolation: 'read committed' }] };
    if (sql.includes('pg_advisory_xact_lock')) lockCount += 1;
    return undefined;
  } };
  const strapi: any = {
    db: {
      inTransaction: () => false,
      transaction: async (callback: any) => { transactionCount += 1; return callback({ trx }); },
      savepoint: async (callback: any) => callback(),
      query: () => ({ findOne: async ({ where }: any) => {
        reservationLookupCount += 1;
        assert.deepEqual(where, { entityType: 'brand', slugKey: 'old-name' });
        return lookupOwner;
      } }),
    },
    documents: (uid: string) => ({ findMany: async ({ status }: any) => uid === UIDS.brand && status === 'published'
      ? [{ documentId: 'brand-a', name: 'Current Name', slug: 'current-name', publishedAt: 'now' }] : [] }),
    contentTypes: { [UIDS.brand]: UIDS.brand },
    config: { get: () => ({ provider: 'local' }) },
    plugin: () => ({ provider: { isPrivate: () => false } }),
    contentAPI: { sanitize: { output: async (row: any) => row } },
  };
  const dto = await readPublicCatalog(strapi, 'brandBySlug', { slug: 'OLD-NAME' });
  assert.equal(dto.slug, 'current-name');
  assert.equal(dto.name, 'Current Name');
  assert.equal(reservationLookupCount, 1);
  assert.equal(transactionCount, 2);
  assert.equal(lockCount, 1);
  lookupOwner = undefined;
  assert.equal(await readPublicCatalog(strapi, 'brandBySlug', { slug: 'old-name' }), undefined);
  const controller = catalogController({ strapi });
  const missing: any = { params: { slug: 'old-name' }, query: {} };
  await (controller as any).getBrandBySlug(missing);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.name, 'NotFoundError');
});

test('slug controllers reject malformed path segments with the contract generic 400', async () => {
  const controllers = catalogController({ strapi: {} });
  for (const action of ['getCategoryBySlug', 'getCollectionBySlug', 'getBrandBySlug']) {
    const ctx: any = { params: { slug: 'bad slug' }, query: {}, status: 200, body: undefined };
    await (controllers as any)[action](ctx);
    assert.equal(ctx.status, 400);
    assert.equal(ctx.body.error.name, 'BadRequestError');
  }
  const unavailable = catalogController({ strapi: { db: { inTransaction: () => { throw new Error('private db detail'); } } } });
  const failed: any = { params: { slug: 'valid-slug' }, query: {} };
  await (unavailable as any).getBrandBySlug(failed);
  assert.equal(failed.status, 503);
  assert.equal(failed.body.error.message, 'Catalog is unavailable.');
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
    [UIDS.brand]: [],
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
      if (uid !== UIDS.definition && !(uid === UIDS.brand && params.status === 'draft')) assert.equal(params.status, 'published');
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
  assert.deepEqual(queries, [UIDS.brand, UIDS.brand, UIDS.definition, UIDS.category, UIDS.product, UIDS.variant]);
  assert.deepEqual(sanitized, [UIDS.category, UIDS.product, UIDS.variant]);
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].slug, product.slug);
  assert.equal((await readPublicCatalog(strapi, 'product', { documentId: product.documentId })).slug, product.slug);
  assert.deepEqual(result.data[0].variants.map((v: any) => v.documentId), [variant.documentId]);
  assert.deepEqual(result.data[0].category.media.map((item: any) => item.url), ['/uploads/cat.webp']);
  assert.deepEqual(result.data[0].media.map((item: any) => item.url), ['/uploads/product.webp']);
  assert.deepEqual(result.data[0].variants[0].media.map((item: any) => item.url), ['/uploads/variant.webp']);
  assert.equal(JSON.stringify(result).includes('draft-only'), false);
});

test('public eligibility scans beyond the Document Service default page without an arbitrary catalog cap', async () => {
  const categories = Array.from({ length: 205 }, (_, i) => ({ documentId: `cat-${String(i).padStart(3, '0')}`,
    id: i + 1, name: `Category ${i}`, slug: `category-${i}`, attributes: {}, publishedAt: 'now' }));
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
