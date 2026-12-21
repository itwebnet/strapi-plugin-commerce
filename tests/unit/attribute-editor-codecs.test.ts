import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScalar, choiceToken, valueFromChoiceToken, editMap, clearMap, pendingInvalidMapValue, pendingInvalidListValue, errorText } from '../../admin/src/utils/attribute-editor';

test('numeric codecs parse complete finite representations without truncation', () => {
  assert.deepEqual(parseScalar('integer', '12'), { valid: true, value: 12 });
  assert.equal(parseScalar('integer', '12.3').valid, false);
  assert.equal(parseScalar('integer', '9007199254740992').valid, false);
  assert.deepEqual(parseScalar('number', '-1.25e2'), { valid: true, value: -125 });
  assert.equal(parseScalar('number', '1.2tail').valid, false);
});

test('choice tokens distinguish absence, false, zero, and empty string', () => {
  const values = ['', 0, false];
  assert.deepEqual(values.map((value) => valueFromChoiceToken(choiceToken(value), values)), values);
  assert.equal(valueFromChoiceToken('unset', values), undefined);
});

test('map edits and clears retain untouched values and invalid input remains invalid', () => {
  const source = { zero: 0, off: false, text: '' };
  assert.deepEqual(editMap(source, 'new', 4), { ...source, new: 4 });
  assert.deepEqual(clearMap(source, 'off'), { zero: 0, text: '' });
  assert.equal(pendingInvalidMapValue(source, 'zero').zero, null);
  assert.deepEqual(pendingInvalidListValue([1, 2, 3], 1), [1, null, 3]);
});

test('nested native errors produce readable text', () => {
  assert.equal(errorText({ attributes: { size: { message: 'Choose a configured value.' } } }), 'Choose a configured value.');
});
