import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeAttributeMapInput, validateAttributeMap, validateDefinitionCandidate } from '../../server/src/services/attribute-validation';
import { definitions } from './fixtures/catalog';

test('typed attributes preserve strings, finite numbers, safe integers, booleans and false/zero required values', () => {
  assert.deepEqual(validateAttributeMap({ department: 'synthetic_apparel' }, definitions, 'cat-apparel', 'category', true), []);
  assert.deepEqual(validateAttributeMap({ powerWatts: 0 }, definitions, 'cat-electronics', 'product', true), []);
  assert.deepEqual(validateAttributeMap({ wireless: false }, definitions, 'cat-electronics', 'variant', true), []);
});

test('rejects coercion, unknown and unsafe keys, nulls, arrays and nested values', () => {
  const errors = validateAttributeMap({ size: 12, extra: true, constructor: 'x', nullable: null, nested: {}, list: [] }, definitions, 'cat-apparel', 'variant', false);
  assert.equal(errors.length, 6);
  assert.ok(errors.every((error) => error.reason === 'ATTRIBUTE_VALUE_INVALID'));
});

test('publication checks requiredness while drafts may omit required values', () => {
  assert.equal(validateAttributeMap({}, definitions, 'cat-apparel', 'variant', false).length, 0);
  assert.equal(validateAttributeMap({}, definitions, 'cat-apparel', 'variant', true)[0]?.reason, 'INCOMPLETE_PUBLICATION');
});

test('definition key syntax and category/level/key tuple uniqueness are enforced', () => {
  assert.equal(validateDefinitionCandidate({ categoryId: 'cat-apparel', key: '__bad', level: 'product', valueType: 'string', required: false }, definitions).length, 1);
  assert.equal(validateDefinitionCandidate({ categoryId: 'cat-apparel', key: 'material', level: 'product', valueType: 'string', required: false }, definitions).length, 1);
});

test('native JSON editor decoding accepts an object representation but never coerces attribute values', () => {
  const values = { department: 'synthetic_apparel' };
  assert.equal(decodeAttributeMapInput(values), values);
  assert.deepEqual(decodeAttributeMapInput(JSON.stringify(values)), values);
  assert.deepEqual(validateAttributeMap(decodeAttributeMapInput(JSON.stringify(values)), definitions, 'cat-apparel', 'category', true), []);
  for (const input of ['{', 'null', '[]', 'false', '42', JSON.stringify(JSON.stringify(values)),
    '{"department":7}', '{"department":null}', '{"department":{}}', '{"unknown":"x"}', '{"__proto__":"x"}']) {
    assert.equal(validateAttributeMap(decodeAttributeMapInput(input), definitions, 'cat-apparel', 'category', false)[0]?.reason, 'ATTRIBUTE_VALUE_INVALID', input);
  }
  assert.deepEqual(validateAttributeMap(decodeAttributeMapInput('{"powerWatts":0}'), definitions, 'cat-electronics', 'product', true), []);
  assert.deepEqual(validateAttributeMap(decodeAttributeMapInput('{"wireless":false}'), definitions, 'cat-electronics', 'variant', true), []);
  assert.equal(validateAttributeMap(decodeAttributeMapInput('{"powerWatts":"0"}'), definitions, 'cat-electronics', 'product', false)[0]?.reason, 'ATTRIBUTE_VALUE_INVALID');
});
