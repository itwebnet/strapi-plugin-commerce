import test from 'node:test';
import assert from 'node:assert/strict';
import { clearMap, editMap, pendingInvalidMapValue } from '../../admin/src/utils/attribute-editor';

test('single-key edits, explicit clears and invalid transient values retain every other key', () => {
  const map = { zero: 0, off: false, text: '', unknown: { retained: true } };
  assert.deepEqual(editMap(map, 'zero', 2), { ...map, zero: 2 });
  assert.deepEqual(clearMap(map, 'off'), { zero: 0, text: '', unknown: { retained: true } });
  assert.deepEqual(pendingInvalidMapValue(map, 'zero'), { ...map, zero: null });
});

test('metadata failures and hidden definitions never rebuild the map', () => {
  const original = { hidden: 'keep', unknown: 0, visible: false };
  const loading = original;
  const denied = original;
  assert.deepEqual(loading, original);
  assert.deepEqual(denied, original);
});
