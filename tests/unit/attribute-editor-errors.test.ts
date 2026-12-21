import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeValidationError, issue, projectConflictErrors } from '../../server/src/services/errors';

test('native error paths are array segments and unsafe keys are reduced to a safe root', async () => {
  class NativeError extends Error { details: any; constructor(message: string, details?: unknown) { super(message); this.details = details; } }
  const load = async () => ({ errors: { ValidationError: NativeError } });
  const safe = await createNativeValidationError([issue('attributes.size', 'Choose a configured value.', 'ATTRIBUTE_VALUE_INVALID')], load);
  assert.deepEqual((safe as NativeError).details.errors[0].path, ['attributes', 'size']);
  const unsafe = await createNativeValidationError([issue('attributes.bad.key', 'Synthetic private detail', 'ATTRIBUTE_DEFINITION_CONFLICT')], load);
  assert.deepEqual((unsafe as NativeError).details.errors[0].path, ['attributes']);
  assert.equal((unsafe as NativeError).message.includes('Synthetic private detail'), false);
});

test('unknown roots are never reflected as native error paths', async () => {
  class NativeError extends Error { details: any; constructor(message: string, details?: unknown) { super(message); this.details = details; } }
  const error = await createNativeValidationError([issue('surprise.private', 'hidden', 'X')], async () => ({ errors: { ValidationError: NativeError } }));
  assert.deepEqual((error as NativeError).details.errors[0].path, ['definition']);
  assert.equal((error as NativeError).message.includes('hidden'), false);
});

test('conflict identities are projected only through native entity and field read permissions', async () => {
  const strapi = {
    requestContext: { get: () => ({ state: { userAbility: {} } }) },
    documents: () => ({ findOne: async ({ documentId }: any) => ({ documentId, attributes: { size: 'S' } }) }),
    plugin: () => ({ service: () => ({ create: () => ({
      can: { read: (entity: any) => entity.documentId !== 'hidden' },
      sanitizeOutput: async (entity: any) => entity.documentId === 'no-field' ? { documentId: entity.documentId } : entity,
    }) }) }),
  };
  const [mixed] = await projectConflictErrors(strapi, [{ ...issue('allowedValues', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'), references: [
    { uid: 'plugin::commerce.product', documentId: 'visible', field: 'attributes' },
    { uid: 'plugin::commerce.product', documentId: 'hidden', field: 'attributes' },
  ] }]);
  assert.equal(mixed.message, 'Conflicting saved records: visible.attributes. Some affected records are not visible.');
  const [fieldDenied] = await projectConflictErrors(strapi, [{ ...issue('allowedValues', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'), references: [
    { uid: 'plugin::commerce.product', documentId: 'no-field', field: 'attributes' },
  ] }]);
  assert.equal(fieldDenied.message, 'A saved catalog record conflicts with this change.');
});

test('missing native actor yields generic conflict feedback', async () => {
  const [error] = await projectConflictErrors({ requestContext: { get: () => ({ state: {} }) } }, [{
    ...issue('key', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'),
    references: [{ uid: 'plugin::commerce.product', documentId: 'synthetic-id', field: 'attributes' }],
  }]);
  assert.equal(error.message, 'A saved catalog record conflicts with this change.');
});
