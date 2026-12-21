import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProduct } from '../../server/src/services/product-service';
import { validateVariant } from '../../server/src/services/variant-service';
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
  const errors = validateDefinitionSave(definition, definitions.map((d) => d.documentId === 'd-material' ? { ...d, required: false } : d), [{ documentId: 'product-1', attributes: {} }]);
  assert.equal(errors[0]?.reason, 'ATTRIBUTE_DEFINITION_CONFLICT');
});

test('existing complete values permit an optional to required transition', () => {
  const definition = { documentId: 'd-material', categoryId: 'cat-apparel', key: 'material', level: 'product' as const, valueType: 'string' as const, required: true };
  assert.deepEqual(validateDefinitionSave(definition, definitions.map((d) => d.documentId === 'd-material' ? { ...d, required: false } : d), [{ documentId: 'product-1', attributes: { material: 'synthetic_cotton' } }]), []);
});

test('definition edits retain other valid keys and do not require absent values of an unchanged required definition in drafts', () => {
  const definition = definitions.find((d) => d.documentId === 'd-material')!;
  const other = { ...definition, documentId: 'd-color', key: 'color', required: false };
  const existing = [...definitions, other];
  assert.deepEqual(validateDefinitionSave(definition, existing, [
    { documentId: 'product-1', attributes: { material: 'cotton', color: 'blue' } },
    { documentId: 'product-2', attributes: { color: 'red' } },
  ]), []);
  assert.ok(validateDefinitionSave({ ...definition, valueType: 'boolean' }, existing, [
    { documentId: 'product-1', attributes: { material: 'cotton', color: 'blue' } },
  ]).length);
});

test('definition list changes preserve compatible values and reject incompatible saved values', () => {
  const definition = { documentId: 'def-size', categoryId: 'cat-apparel', key: 'size', level: 'variant' as const, valueType: 'string' as const, required: false, allowedValues: ['S', 'M'] };
  assert.deepEqual(validateDefinitionSave({ ...definition, displayName: 'Size' }, [definition], [{ documentId: 'v1', attributes: { size: 'S' } }]), []);
  assert.equal(validateDefinitionSave({ ...definition, allowedValues: ['M', 'L'] }, [definition], [{ documentId: 'v1', attributes: { size: 'S' } }])[0]?.reason, 'ATTRIBUTE_DEFINITION_CONFLICT');
});

test('explicit null attribute maps and non-string supplied product names are rejected', () => {
  assert.ok(validateCategory({ attributes: null }, definitions, 'cat-apparel', false).length);
  assert.ok(validateProduct({ attributes: null }, [], definitions, 'cat-apparel', false).length);
  assert.ok(validateProduct({ name: 7 }, [], definitions, 'cat-apparel', false).length);
  assert.ok(validateVariant({ attributes: null }, [], definitions, 'cat-apparel', false).length);
});
