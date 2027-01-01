import test from 'node:test';
import assert from 'node:assert/strict';
import { canReparent, classifyCatalogUid, findSkuConflict, relationTargets, validateRelationCandidate, validateRetainedProductVariant } from '../../server/src/services/catalog-integrity';
import { validateDefinitionDelete } from '../../server/src/services/attribute-definition-service';
import { createNativeValidationError } from '../../server/src/services/errors';
import { registerCatalogMutationBoundary } from '../../server/src/services/catalog-mutation';
import { UIDS } from '../../server/src/uids';

test('resolves set/connect logical parent and rejects ambiguous native relation commands', () => {
  assert.equal(relationTargets({ set: [{ documentId: 'a' }] }).length, 1);
  const result = validateRelationCandidate(undefined, { set: [{ documentId: 'a' }, { documentId: 'b' }] }, new Map(), 'category', true);
  assert.equal(result.errors[0]?.reason, 'RELATIONSHIP_CONFLICT');
});

test('native scalar, array, object and disconnect commands resolve one prospective target', () => {
  const physical = new Map([['8', 'a'], ['9', 'b']]);
  assert.equal(validateRelationCandidate('a', { connect: [{ id: 9 }] }, physical, 'category', true).target, 'b');
  assert.equal(validateRelationCandidate('a', { disconnect: [{ documentId: 'a' }] }, physical, 'category', true).target, undefined);
  assert.equal(validateRelationCandidate('a', [{ documentId: 'b' }], physical, 'category', true).target, 'b');
  assert.equal(validateRelationCandidate('a', { connect: [{ documentId: 'b' }], disconnect: [{ documentId: 'a' }] }, physical, 'category', true).target, 'b');
  assert.ok(validateRelationCandidate('a', { set: [{ documentId: 'b' }], connect: [{ documentId: 'a' }] }, physical, 'category', true).errors.length);
});

test('native relation target scalars and single-object set/connect/disconnect forms are accepted', () => {
  assert.equal(validateRelationCandidate(undefined, 'category-a', new Map(), 'category', true).target, 'category-a');
  assert.equal(validateRelationCandidate(undefined, { set: { documentId: 'category-a' } } as any, new Map(), 'category', true).target, 'category-a');
  assert.equal(validateRelationCandidate(undefined, { connect: { id: 8 } } as any, new Map([['8', 'category-a']]), 'category', true).target, 'category-a');
  assert.equal(validateRelationCandidate('category-a', { disconnect: { documentId: 'category-a' } } as any, new Map(), 'category', false).target, undefined);
});

test('physical and logical aliases for one target are harmless, but unknown required disconnect fails', () => {
  const result = validateRelationCandidate('a', { connect: [{ id: 8 }, { documentId: 'a' }] }, new Map([['8', 'a']]), 'category', true);
  assert.equal(result.target, 'a');
  assert.deepEqual(result.errors, []);
  assert.equal(validateRelationCandidate('a', { disconnect: [{ documentId: 'a' }] }, new Map(), 'category', true).errors[0]?.reason, 'RELATIONSHIP_CONFLICT');
});

test('physical IDs resolve to logical document IDs and published children require unpublish to reparent', () => {
  const resolved = validateRelationCandidate(undefined, { connect: [{ id: 8 }] }, new Map([['8', 'category-a']]), 'category', true);
  assert.equal(resolved.target, 'category-a');
  assert.equal(canReparent([{ documentId: 'p', published: true, parentId: 'a' }], 'b')[0]?.reason, 'RELATIONSHIP_CONFLICT');
  assert.deepEqual(canReparent([{ documentId: 'p', published: false, parentId: 'a' }], 'b'), []);
});

test('SKU ownership excludes both snapshots of the same logical owner and catches other owners', () => {
  assert.equal(findSkuConflict({ documentId: 'a', sku: 'SYN-A' }, [{ documentId: 'a', sku: 'SYN-A' }]), undefined);
  assert.equal(findSkuConflict({ documentId: 'a', sku: 'SYN-A' }, [{ documentId: 'b', sku: 'SYN-A' }])?.documentId, 'b');
});

test('retained published products cannot lose their last complete stored variant', () => {
  assert.equal(validateRetainedProductVariant(true, [{ documentId: 'v', complete: false }])[0]?.reason, 'INCOMPLETE_PUBLICATION');
  assert.deepEqual(validateRetainedProductVariant(true, [{ documentId: 'v', complete: true }]), []);
});

test('definition deletion sees draft or published maps and rejects referenced definitions', () => {
  assert.equal(validateDefinitionDelete({ categoryId: 'a', key: 'material', level: 'product', valueType: 'string', required: false }, [{ documentId: 'draft-1', attributes: { material: 'cotton' } }])[0]?.reason, 'ATTRIBUTE_DEFINITION_CONFLICT');
  assert.deepEqual(validateDefinitionDelete({ categoryId: 'a', key: 'material', level: 'product', valueType: 'string', required: false }, [{ documentId: 'draft-1', attributes: {} }]), []);
});

test('catalog failures use the native Strapi ValidationError constructor and retain reason fields', async () => {
  class NativeValidationError extends Error {
    status = 400;
    details: unknown;
    constructor(message: string, details: unknown) { super(message); this.details = details; }
  }
  const error = await createNativeValidationError([{ path: 'sku', message: 'Taken.', reason: 'SKU_CONFLICT' }],
    async () => ({ errors: { ValidationError: NativeValidationError } }));
  assert.ok(error instanceof NativeValidationError);
  assert.deepEqual(error.details, { errors: [{ path: ['sku'], message: 'Taken.', reason: 'SKU_CONFLICT' }] });
});

test('the registered Document Service boundary guards every per-document native bulk publication call', async () => {
  let middleware: ((context: any, next: () => Promise<any>) => Promise<any>) | undefined;
  const validatedDrafts: string[] = [];
  const publishedCategories = new Set<string>();
  const categoryIds = ['cat-a', 'cat-b'];
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined,
    transaction: async (cb: any) => cb(trx) };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb(),
      query: () => ({ findOne: async () => null, create: async () => ({}) }) },
    dirs: { app: { root: process.cwd() } },
    documents: Object.assign((uid: string) => ({
      findOne: async (params: any) => {
        if (uid === UIDS.category && params.status === 'draft') {
          validatedDrafts.push(params.documentId);
          return { documentId: params.documentId, name: params.documentId, slug: params.documentId, attributes: {} };
        }
        if (uid === UIDS.category && params.status === 'published' && publishedCategories.has(params.documentId)) {
          return { documentId: params.documentId, name: params.documentId, slug: params.documentId, attributes: {}, publishedAt: 'now' };
        }
        return null;
      },
      findMany: async (params: any) => {
        if (uid !== UIDS.category) return [];
        return categoryIds
          .filter((documentId) => params.status !== 'published' || publishedCategories.has(documentId))
          .map((documentId) => ({ documentId, name: documentId, slug: documentId, attributes: {},
            ...(params.status === 'published' ? { publishedAt: 'now' } : {}) }));
      },
    }), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  assert.ok(middleware);
  let nextCalls = 0;
  for (const documentId of ['cat-a', 'cat-b']) {
    await middleware!({ uid: UIDS.category, action: 'publish', params: { documentId } }, async () => {
      nextCalls += 1;
      publishedCategories.add(documentId);
      return { documentId };
    });
  }
  assert.equal(nextCalls, 2);
  assert.deepEqual([...new Set(validatedDrafts)], ['cat-a', 'cat-b']);
});

test('conflicting physical and logical aliases on the same relation object are rejected', () => {
  const physical = new Map([['8', 'a'], ['9', 'b']]);
  assert.ok(validateRelationCandidate('a', { set: [{ documentId: 'a', id: 9 }] }, physical, 'category', true).errors.length);
  assert.equal(validateRelationCandidate('a', { set: [{ documentId: 'a', id: 8 }] }, physical, 'category', true).target, 'a');
});

test('collection UID is explicitly classified and never falls through variant or definition dispatch', () => {
  assert.equal(classifyCatalogUid(UIDS.collection), 'collection');
  assert.equal(classifyCatalogUid(UIDS.variant), 'variant');
  assert.equal(classifyCatalogUid(UIDS.definition), 'definition');
  assert.equal(classifyCatalogUid('plugin::other.thing'), 'unknown');
});

test('native product publication accepts a complete stored draft variant without publishing it', async () => {
  const category = { id: 1, documentId: 'cat', name: 'Category', slug: 'category', attributes: {}, publishedAt: null };
  const pubCategory = { ...category, id: 2, publishedAt: 'now' };
  const product = { id: 3, documentId: 'prod', name: 'Product', slug: 'product', attributes: {}, category, publishedAt: null };
  const pubProduct = { ...product, id: 4, category: pubCategory, publishedAt: 'now' };
  const variant = { id: 5, documentId: 'var', sku: 'SYN-1', priceAmount: '49.90', currency: 'USD', stock: 0,
    attributes: {}, product, publishedAt: null };
  let published = false;
  let middleware: any;
  let activeReads = 0;
  const query = async (uid: string, params: any) => {
    assert.equal(activeReads++, 0, 'plugin queries must be sequential on the same transaction');
    try {
      await Promise.resolve();
      const allowed: Record<string, string[]> = { [UIDS.category]: ['products', 'media'], [UIDS.product]: ['category', 'variants', 'collections', 'media', 'brand'],
        [UIDS.variant]: ['product', 'media'], [UIDS.definition]: ['category'], [UIDS.brand]: ['logo'] };
      for (const field of Object.keys(params.populate ?? {})) assert.ok(allowed[uid].includes(field), `invalid populate field ${uid}.${field}`);
      assert.equal(params.page, undefined);
      assert.equal(params.pageSize, undefined);
      if (uid === UIDS.category) return params.status === 'published' ? [pubCategory] : [category];
      if (uid === UIDS.product) return params.status === 'published' ? (published ? [pubProduct] : []) : [product];
      if (uid === UIDS.variant) return params.status === 'published' ? [] : [variant];
      return [];
    } finally { activeReads--; }
  };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb(),
      query: () => ({ findOne: async () => null, create: async () => ({}) }) },
    documents: Object.assign((uid: string) => ({
      findMany: (params: any) => query(uid, params),
      findOne: async (params: any) => (await query(uid, params)).find((row: any) => row.documentId === params.documentId) ?? null,
    }), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  await middleware({ uid: UIDS.product, action: 'publish', params: { documentId: 'prod' } }, async () => {
    published = true;
    return { documentId: 'prod', entries: [pubProduct] };
  });
  assert.equal(published, true);
  assert.deepEqual(await strapi.documents(UIDS.variant).findMany({ status: 'published' }), []);
});

test('native Content Manager category update decodes JSON editor text before validation and persistence', async () => {
  let category = { id: 1, documentId: 'cat', name: 'Synthetic Apparel', slug: 'synthetic-apparel', attributes: {}, products: [], publishedAt: null };
  const definition = { id: 2, documentId: 'def', category: { id: 1, documentId: 'cat' },
    key: 'department', level: 'category', valueType: 'string', required: false };
  let middleware: any;
  const query = async (uid: string, params: any) => {
    if (uid === UIDS.category) return params.status === 'published' ? [] : [category];
    if (uid === UIDS.definition) return [definition];
    return [];
  };
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb(),
      query: () => ({ findOne: async () => null }) },
    documents: Object.assign((uid: string) => ({
      findMany: (params: any) => query(uid, params),
      findOne: async (params: any) => (await query(uid, params)).find((row: any) => row.documentId === params.documentId) ?? null,
    }), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  const context = { uid: UIDS.category, action: 'update', params: { documentId: 'cat', status: 'draft',
    data: { name: category.name, attributes: JSON.stringify({ department: 'synthetic_apparel' }, null, 2), products: { connect: [], disconnect: [] } } } };
  let nextCalls = 0;
  await middleware(context, async () => {
    nextCalls += 1;
    assert.deepEqual(context.params.data.attributes, { department: 'synthetic_apparel' });
    assert.ok(!Object.hasOwn(context.params.data, 'products'));
    category = { ...category, attributes: context.params.data.attributes };
    return category;
  });
  assert.equal(nextCalls, 1);
  assert.deepEqual(category.attributes, { department: 'synthetic_apparel' });
});
