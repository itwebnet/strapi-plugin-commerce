import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalMembershipIds, discardCallerMembershipSnapshot, removeMembershipId, validateCollectionName, validateMembershipSnapshot } from '../../server/src/services/collection-service';

test('collection names reject blank text without imposing uniqueness', () => {
  assert.equal(validateCollectionName('  '), false);
  assert.equal(validateCollectionName('Seasonal'), true);
  assert.equal(validateCollectionName('Seasonal'), true);
});

test('membership snapshots canonicalize distinct IDs and treat legacy null as empty', () => {
  assert.deepEqual(canonicalMembershipIds(['b', 'a', 'b']), ['a', 'b']);
  assert.deepEqual(canonicalMembershipIds(null), []);
  assert.deepEqual(canonicalMembershipIds(undefined), []);
});

test('membership snapshots reject malformed non-null values', () => {
  assert.throws(() => canonicalMembershipIds(['a', '']));
  assert.throws(() => canonicalMembershipIds('a'));
  assert.throws(() => validateMembershipSnapshot(['b', 'a']));
  assert.throws(() => validateMembershipSnapshot(['a', 'a']));
  assert.deepEqual(validateMembershipSnapshot(['a', 'b']), ['a', 'b']);
});

test('deleting one collection ID preserves every other membership', () => {
  assert.deepEqual(removeMembershipId(['a', 'b', 'c'], 'b'), ['a', 'c']);
});

test('caller private snapshot input is discarded without dropping other Product data', () => {
  const data = { name: 'Preserved', collectionMembershipIds: ['attacker-controlled'] };
  discardCallerMembershipSnapshot(data);
  assert.deepEqual(data, { name: 'Preserved' });
});
