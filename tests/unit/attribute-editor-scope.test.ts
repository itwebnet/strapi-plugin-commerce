import test from 'node:test';
import assert from 'node:assert/strict';
import {
  candidateRelation,
  AttributeScopeGate,
  definitionFromContentManagerRow,
  loadAllAttributeDefinitions,
  relationId,
  resolveAttributeScope,
  verifiedCategoryId,
  verifiedProductCategoryId,
} from '../../admin/src/utils/attribute-scope';

test('native saved relations and live connect/disconnect candidates resolve conservatively', () => {
  assert.equal(relationId({ id: 8 }), undefined);
  assert.equal(candidateRelation({ documentId: 'cat-a' }, undefined), 'cat-a');
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { connect: [{ documentId: 'cat-b' }], disconnect: [{ documentId: 'cat-a' }] }), 'cat-b');
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { disconnect: [{ documentId: 'cat-a' }] }), undefined);
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { disconnect: [{ documentId: 'cat-b' }] }), undefined);
  assert.equal(candidateRelation(undefined, { connect: [{ documentId: 'cat-b' }] }), 'cat-b');
  assert.equal(candidateRelation(undefined, { connect: [{ id: 23 }] }), undefined);
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { connect: [{ documentId: 'cat-b' }, { documentId: 'cat-c' }] }), undefined);
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { connect: [{ id: 8, apiData: { documentId: 'cat-b' } }], disconnect: [{ id: 7, apiData: { documentId: 'cat-a' } }] }), 'cat-b');
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { set: [{ documentId: 'cat-b' }] }), 'cat-b');
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { set: [{ documentId: 'cat-b' }], disconnect: [{ documentId: 'cat-a' }] }), undefined);
});

test('scope orchestration resolves an existing product parent through the native relation endpoint and applies the live delta', async () => {
  const calls: Array<{ url: string; params?: Record<string, string | number> }> = [];
  const get = async (url: string, options?: { params?: Record<string, string | number> }) => {
    calls.push({ url, params: options?.params });
    if (url.startsWith('/content-manager/relations/plugin::commerce.product/')) {
      return { data: { results: [{ id: 4, documentId: 'cat-saved' }], pagination: { page: 1, pageCount: 1, pageSize: 10, total: 1 } } };
    }
    if (url === '/content-manager/collection-types/plugin::commerce.category/cat-next?status=draft') {
      return { data: { data: { documentId: 'cat-next' }, meta: {} } };
    }
    return { data: { results: [{ documentId: 'def-next', key: 'material', level: 'product', valueType: 'string', required: false,
      displayName: null, allowedValues: null, category: { documentId: 'cat-next' } }], pagination: { page: 1, pageCount: 1 } } };
  };
  const result = await resolveAttributeScope({
    get,
    model: 'plugin::commerce.product',
    documentId: 'product-1',
    isCreatingEntry: false,
    relationValue: { connect: [{ id: 5, apiData: { documentId: 'cat-next' } }], disconnect: [{ id: 4, apiData: { documentId: 'cat-saved' } }] },
  });
  assert.equal(result.complete, true);
  assert.equal(result.definitions[0].categoryId, 'cat-next');
  assert.equal(calls[0].url, '/content-manager/relations/plugin::commerce.product/product-1/category');
  assert.deepEqual(calls[0].params, { status: 'draft', page: 1, pageSize: 10 });
  assert.equal(calls.some((call) => call.url.includes('product-1?status=draft')), false);
  assert.ok(calls.some((call) => call.url.endsWith('cat-next?status=draft')));
  assert.deepEqual(calls.at(-1)?.params, { 'filters[category][documentId][$eq]': 'cat-next', 'filters[level][$eq]': 'product', page: 1, pageSize: 100 });
});

test('new product scope uses isCreatingEntry and never requests the literal create relation', async () => {
  const calls: string[] = [];
  const result = await resolveAttributeScope({
    get: async (url) => {
      calls.push(url);
      if (url.endsWith('category-new?status=draft')) return { data: { data: { documentId: 'category-new' }, meta: {} } };
      return { data: { results: [], pagination: { page: 1, pageCount: 1 } } };
    },
    model: 'plugin::commerce.product',
    documentId: undefined,
    isCreatingEntry: true,
    relationValue: { connect: [{ id: 7, apiData: { documentId: 'category-new' } }] },
  });
  assert.equal(result.complete, true);
  assert.equal(calls.some((url) => url.includes('/relations/') || url.includes('/create/')), false);
});

test('variant scope resolves saved product then its category through native relation results and confirms both drafts', async () => {
  const calls: string[] = [];
  const get = async (url: string) => {
    calls.push(url);
    if (url === '/content-manager/relations/plugin::commerce.variant/variant-1/product') {
      return { data: { results: [{ id: 8, documentId: 'product-1' }], pagination: { page: 1, pageCount: 1, total: 1 } } };
    }
    if (url === '/content-manager/collection-types/plugin::commerce.product/product-1?status=draft') {
      return { data: { data: { documentId: 'product-1', category: 1 }, meta: {} } };
    }
    if (url === '/content-manager/relations/plugin::commerce.product/product-1/category') {
      return { data: { results: [{ id: 3, documentId: 'category-1' }], pagination: { page: 1, pageCount: 1, total: 1 } } };
    }
    if (url === '/content-manager/collection-types/plugin::commerce.category/category-1?status=draft') {
      return { data: { data: { documentId: 'category-1' }, meta: {} } };
    }
    return { data: { results: [], pagination: { page: 1, pageCount: 1 } } };
  };
  const result = await resolveAttributeScope({ get, model: 'plugin::commerce.variant', documentId: 'variant-1', isCreatingEntry: false });
  assert.equal(result.complete, true);
  assert.ok(calls.includes('/content-manager/relations/plugin::commerce.variant/variant-1/product'));
  assert.ok(calls.includes('/content-manager/relations/plugin::commerce.product/product-1/category'));
  assert.ok(calls.includes('/content-manager/collection-types/plugin::commerce.product/product-1?status=draft'));
  assert.ok(calls.includes('/content-manager/collection-types/plugin::commerce.category/category-1?status=draft'));
});

test('relation counts without native relation results never become parent identities', async () => {
  const result = await resolveAttributeScope({
    get: async (url) => url.startsWith('/content-manager/relations/')
      ? { data: { count: 1, pagination: { page: 1, pageCount: 1, total: 1 } } }
      : { data: { results: [], pagination: { page: 1, pageCount: 1 } } },
    model: 'plugin::commerce.product', documentId: 'product-1', isCreatingEntry: false,
    relationValue: { connect: [{ id: 9, documentId: 'category-1' }] },
  });
  assert.equal(result.complete, false);
  assert.deepEqual(result.definitions, []);
});

test('parent and category details require identity-matched readable draft responses', () => {
  assert.equal(verifiedCategoryId({ data: { data: { documentId: 'cat-a' }, meta: {} } }, 'cat-a'), 'cat-a');
  assert.equal(verifiedCategoryId({ data: { data: { documentId: 'other' }, meta: {} } }, 'cat-a'), undefined);
  assert.equal(verifiedCategoryId({ data: { data: { id: 99 }, meta: {} } }, 'cat-a'), undefined);
  assert.equal(verifiedProductCategoryId({ data: { data: { documentId: 'prod-a', category: { documentId: 'cat-a' } }, meta: {} } }, 'prod-a'), 'cat-a');
  assert.equal(verifiedProductCategoryId({ data: { data: { documentId: 'prod-a', category: { id: 4 } }, meta: {} } }, 'prod-a'), undefined);
});

test('definition results must retain readable identity, scope and required metadata', () => {
  const row = { documentId: 'def-a', key: 'material', level: 'product', valueType: 'string', required: false, allowedValues: null, category: { documentId: 'cat-a' } };
  assert.equal(definitionFromContentManagerRow(row, 'cat-a', 'product')?.documentId, 'def-a');
  assert.equal(definitionFromContentManagerRow({ ...row, category: { documentId: 'cat-b' } }, 'cat-a', 'product'), undefined);
  assert.equal(definitionFromContentManagerRow({ ...row, level: 'variant' }, 'cat-a', 'product'), undefined);
  assert.equal(definitionFromContentManagerRow({ ...row, allowedValues: undefined }, 'cat-a', 'product'), undefined);
  assert.equal(definitionFromContentManagerRow({ ...row, documentId: undefined }, 'cat-a', 'product'), undefined);
});

test('adapter paginates through pageCount and fails closed on incomplete or changing metadata', async () => {
  const calls: number[] = [];
  const page = async (number: number) => {
    calls.push(number);
    const row = { documentId: `def-${number}`, key: `key${number}`, level: 'product', valueType: 'string', required: false, allowedValues: null, category: { documentId: 'cat-a' } };
    return { data: { results: [row], pagination: { page: number, pageCount: 3 } } };
  };
  const loaded = await loadAllAttributeDefinitions(page, 'cat-a', 'product');
  assert.deepEqual(calls, [1, 2, 3]);
  assert.equal(loaded.complete, true);
  assert.equal(loaded.definitions.length, 3);
  const missingMeta = await loadAllAttributeDefinitions(async () => ({ data: { results: [] } }), 'cat-a', 'product');
  assert.deepEqual(missingMeta, { definitions: [], complete: false });
  const changing = await loadAllAttributeDefinitions(async (number) => ({ data: { results: [], pagination: { page: number, pageCount: number === 1 ? 2 : 3 } } }), 'cat-a', 'product');
  assert.equal(changing.complete, false);
});

test('scope gate discards stale asynchronous responses and hides old definitions synchronously', () => {
  const gate = new AttributeScopeGate();
  const parentA = gate.begin('product:create:cat-a');
  const parentB = gate.begin('product:create:cat-b');
  assert.equal(gate.isCurrent(parentA, 'product:create:cat-b'), false);
  assert.equal(gate.isCurrent(parentB, 'product:create:cat-b'), true);
  assert.equal(gate.matches('product:create:cat-a', 'product:create:cat-b'), false);
  const rejectedWriteRefresh = gate.begin('product:create:cat-b');
  assert.equal(gate.isCurrent(parentB, 'product:create:cat-b'), false);
  assert.equal(gate.isCurrent(rejectedWriteRefresh, 'product:create:cat-b'), true);
});


test('scope orchestration requests subsequent native CM pages with flat pagination parameters', async () => {
  const pages: number[] = [];
  const result = await resolveAttributeScope({
    model: 'plugin::commerce.category', documentId: 'cat-a', isCreatingEntry: false,
    get: async (url, options) => {
      if (url.endsWith('cat-a?status=draft')) return { data: { data: { documentId: 'cat-a' } } };
      const page = options?.params?.page;
      assert.equal(typeof page, 'number');
      assert.equal(options?.params?.pageSize, 100);
      assert.equal(options?.params?.['pagination[page]'], undefined);
      pages.push(page as number);
      return { data: { results: [{ documentId: `def-${page}`, key: `key${page}`, category: { documentId: 'cat-a' },
        level: 'category', valueType: 'string', required: false, allowedValues: null }], pagination: { page, pageCount: 2 } } };
    },
  });
  assert.equal(result.complete, true);
  assert.deepEqual(pages, [1, 2]);
  assert.equal(result.definitions.length, 2);
});
