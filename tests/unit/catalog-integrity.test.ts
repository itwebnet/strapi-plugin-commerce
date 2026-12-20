import test from 'node:test';
import assert from 'node:assert/strict';
import { canReparent, findSkuConflict, relationTargets, validateRelationCandidate, validateRetainedProductVariant } from '../../server/src/services/catalog-integrity';
import { validateDefinitionDelete } from '../../server/src/services/attribute-definition-service';

test('resolves set/connect logical parent and rejects ambiguous native relation commands', () => {
  assert.equal(relationTargets({ set: [{ documentId: 'a' }] }).length, 1);
  const result = validateRelationCandidate(undefined, { set: [{ documentId: 'a' }, { documentId: 'b' }] }, new Map(), 'category', true);
  assert.equal(result.errors[0]?.reason, 'RELATIONSHIP_CONFLICT');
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
