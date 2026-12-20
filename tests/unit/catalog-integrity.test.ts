import test from 'node:test';
import assert from 'node:assert/strict';
import { canReparent, findSkuConflict, relationTargets, validateRelationCandidate, validateRetainedProductVariant } from '../../server/src/services/catalog-integrity';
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
  assert.deepEqual(error.details, { errors: [{ path: 'sku', message: 'Taken.', reason: 'SKU_CONFLICT' }] });
});

test('the registered Document Service boundary guards native bulk publication once and validates every selected document', async () => {
  let middleware: ((context: any, next: () => Promise<any>) => Promise<any>) | undefined;
  const validatedDrafts: string[] = [];
  const trx = { raw: async (sql: string) => sql.startsWith('SHOW') ? { rows: [{ transaction_isolation: 'read committed' }] } : undefined,
    transaction: async (cb: any) => cb(trx) };
  const strapi: any = {
    db: { inTransaction: () => false, transaction: async (cb: any) => cb({ trx }), savepoint: async (cb: any) => cb() },
    documents: Object.assign((uid: string) => ({
      findOne: async (params: any) => {
        if (uid === UIDS.category && params.status === 'draft') {
          validatedDrafts.push(params.documentId);
          return { documentId: params.documentId, name: params.documentId, attributes: {} };
        }
        if (uid === UIDS.category && params.status === 'published') return { documentId: params.documentId, name: params.documentId, attributes: {}, publishedAt: 'now' };
        return null;
      },
      findMany: async () => [],
    }), { use: (fn: any) => { middleware = fn; } }),
    contentTypes: {},
  };
  registerCatalogMutationBoundary(strapi);
  assert.ok(middleware);
  let nextCalls = 0;
  await middleware!({ uid: UIDS.category, action: 'publishMany', params: { documentIds: ['cat-a', 'cat-b'] } }, async () => {
    nextCalls += 1;
    return undefined;
  });
  assert.equal(nextCalls, 1);
  assert.deepEqual([...new Set(validatedDrafts)], ['cat-a', 'cat-b']);
});
