import test from 'node:test';
import assert from 'node:assert/strict';
import {
  candidateRelation,
  AttributeScopeGate,
  definitionFromContentManagerRow,
  loadAllAttributeDefinitions,
  relationId,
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
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { set: [{ documentId: 'cat-b' }] }), 'cat-b');
  assert.equal(candidateRelation({ documentId: 'cat-a' }, { set: [{ documentId: 'cat-b' }], disconnect: [{ documentId: 'cat-a' }] }), undefined);
});

test('parent and category details require identity-matched readable draft responses', () => {
  assert.equal(verifiedCategoryId({ data: { documentId: 'cat-a' } }, 'cat-a'), 'cat-a');
  assert.equal(verifiedCategoryId({ data: { documentId: 'other' } }, 'cat-a'), undefined);
  assert.equal(verifiedCategoryId({ data: { id: 99 } }, 'cat-a'), undefined);
  assert.equal(verifiedProductCategoryId({ data: { documentId: 'prod-a', category: { documentId: 'cat-a' } } }, 'prod-a'), 'cat-a');
  assert.equal(verifiedProductCategoryId({ data: { documentId: 'prod-a', category: { id: 4 } } }, 'prod-a'), undefined);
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
