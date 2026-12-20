import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCategory } from '../../server/src/services/category-service';
import { validateDefinitionSave } from '../../server/src/services/attribute-definition-service';
import { definitions } from './fixtures/catalog';

test('category drafts may be incomplete while publication requires name and required attributes', () => {
  assert.deepEqual(validateCategory({}, definitions, 'cat-apparel', false), []);
  const errors = validateCategory({ name: 'Apparel', attributes: {} }, definitions, 'cat-apparel', true);
  assert.ok(errors.some((error) => error.path === 'attributes.department'));
});

test('making a definition required is rejected when any affected stored snapshot lacks its value', () => {
  const definition = { documentId: 'd-material', categoryId: 'cat-apparel', key: 'material', level: 'product' as const, valueType: 'string' as const, required: true };
  const errors = validateDefinitionSave(definition, definitions, [{ documentId: 'product-1', attributes: {} }]);
  assert.equal(errors[0]?.reason, 'ATTRIBUTE_DEFINITION_CONFLICT');
});

test('existing complete values permit an optional to required transition', () => {
  const definition = { documentId: 'd-material', categoryId: 'cat-apparel', key: 'material', level: 'product' as const, valueType: 'string' as const, required: true };
  assert.deepEqual(validateDefinitionSave(definition, definitions, [{ documentId: 'product-1', attributes: { material: 'synthetic_cotton' } }]), []);
});
