import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeValidationError, issue, projectConflictErrors } from '../../server/src/services/errors';

test('native error paths are validated array segments and unsafe keys reduce to a real field root', async () => {
  class NativeError extends Error { details: { errors: Array<{ path: string[] }> }; constructor(message: string, details?: unknown) { super(message); this.details = details as typeof this.details; } }
  const load = async () => ({ errors: { ValidationError: NativeError } });
  const safe = await createNativeValidationError([issue('attributes.size', 'Choose a configured value.', 'ATTRIBUTE_VALUE_INVALID')], load);
  assert.deepEqual((safe as NativeError).details.errors[0].path, ['attributes', 'size']);
  const unsafe = await createNativeValidationError([issue('attributes.bad.key', 'Synthetic private detail', 'ATTRIBUTE_DEFINITION_CONFLICT')], load);
  assert.deepEqual((unsafe as NativeError).details.errors[0].path, ['attributes']);
  assert.equal(unsafe.message.includes('Synthetic private detail'), false);
  const unknown = await createNativeValidationError([issue('surprise.private', 'hidden', 'X')], load);
  assert.deepEqual((unknown as NativeError).details.errors[0].path, ['attributes']);
  assert.equal(unknown.message.includes('hidden'), false);
});

test('conditional entity and field access controls conflict identity projection; hidden multiplicity is collapsed', async () => {
  const calls: string[] = [];
  const strapi = {
    requestContext: { get: () => ({ state: { userAbility: {} } }) },
    documents: () => ({ findOne: async (params: Record<string, unknown>) => ({ documentId: params.documentId as string, attributes: { size: 'private-value' } }) }),
    plugin: () => ({ service: () => ({ create: () => ({
      can: (action: string, entity?: unknown, field?: string) => {
        assert.equal(action, 'read');
        const row = entity as { documentId: string };
        calls.push(`${row.documentId}:${field ?? 'entity'}`);
        return !row.documentId.startsWith('hidden') && !(row.documentId === 'no-field' && field === 'attributes');
      },
      sanitizeOutput: async (entity: unknown) => {
        const row = entity as { documentId: string; attributes?: unknown };
        return row.documentId === 'no-field' ? { documentId: row.documentId } : { ...row };
      },
    }) }) }),
  };
  const [mixed] = await projectConflictErrors(strapi, [{ ...issue('allowedValues', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'), references: [
    { uid: 'plugin::commerce.product', documentId: 'visible', field: 'attributes' },
    { uid: 'plugin::commerce.product', documentId: 'hidden', field: 'attributes' },
    { uid: 'plugin::commerce.product', documentId: 'hidden-again', field: 'attributes' },
  ] }]);
  assert.equal(mixed.message, 'Conflicting saved records need repair: visible.attributes. Additional affected records are not visible.');
  const [fieldDenied] = await projectConflictErrors(strapi, [{ ...issue('allowedValues', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'), references: [
    { uid: 'plugin::commerce.product', documentId: 'no-field', field: 'attributes' },
  ] }]);
  assert.equal(fieldDenied.message, 'A saved catalog record conflicts with this change.');
  assert.deepEqual(calls, ['visible:entity', 'visible:attributes', 'hidden:entity', 'hidden-again:entity', 'no-field:entity', 'no-field:attributes']);
});

test('missing actors and unrelated conflicts never reveal protected identifiers, keys, values or counts', async () => {
  const [error] = await projectConflictErrors({ requestContext: { get: () => ({ state: {} }) } }, [{
    ...issue('attributes.secret', 'Private saved value', 'ATTRIBUTE_DEFINITION_CONFLICT'),
    references: [
      { uid: 'plugin::commerce.product', documentId: 'synthetic-private-id', field: 'attributes' },
      { uid: 'plugin::commerce.product', documentId: 'synthetic-private-id-2', field: 'attributes' },
    ],
  }]);
  assert.equal(error.message, 'A saved catalog record conflicts with this change.');
  assert.equal(JSON.stringify(error).includes('secret'), false);
  assert.equal(JSON.stringify(error).includes('synthetic-private-id'), false);
  const unreferenced = await projectConflictErrors(undefined, [
    issue('documentId', 'Saved record private id.', 'RELATIONSHIP_CONFLICT'),
    issue('documentId', 'Another saved record private id.', 'RELATIONSHIP_CONFLICT'),
  ]);
  assert.equal(unreferenced.length, 1);
  assert.equal(unreferenced[0].message, 'A saved catalog record conflicts with this change.');
});
