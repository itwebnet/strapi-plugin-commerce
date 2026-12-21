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

test('pinned native read action and sanitization contract control conditional entity and field projection', async () => {
  const calls: string[] = [];
  const nativeRead = 'plugin::content-manager.explorer.read';
  const strapi = {
    requestContext: { get: () => ({ state: { userAbility: {} } }) },
    documents: () => ({ findOne: async (params: Record<string, unknown>) => ({ documentId: params.documentId as string, attributes: { size: 'private-value' } }) }),
    plugin: () => ({ service: () => ({ create: () => ({
      can: (action: string, entity?: unknown, field?: string) => {
        assert.equal(action, nativeRead);
        const row = entity as { documentId: string };
        calls.push(`${row.documentId}:${field ?? 'entity'}`);
        return !row.documentId.startsWith('hidden') && !(row.documentId === 'no-field' && field === 'attributes');
      },
      sanitizeOutput: async function (entity: unknown) {
        assert.equal(arguments.length, 1, 'pinned sanitizeOutput defaults to the native read action');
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
  assert.equal(mixed.message, 'This change conflicts with readable saved records: visible.attributes. Additional affected records are not visible.');
  assert.deepEqual(mixed.path, ['allowedValues']);
  assert.equal(mixed.reason, 'ATTRIBUTE_DEFINITION_CONFLICT');
  const [fieldDenied] = await projectConflictErrors(strapi, [{ ...issue('allowedValues', 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'), references: [
    { uid: 'plugin::commerce.product', documentId: 'no-field', field: 'attributes' },
  ] }]);
  assert.equal(fieldDenied.message, 'A saved catalog record conflicts with this change.');
  assert.deepEqual(calls, ['visible:entity', 'visible:attributes', 'hidden:entity', 'hidden-again:entity', 'no-field:entity', 'no-field:attributes']);
});

test('ordinary validation preserves native field paths and reasons while duplicate SKU keeps the Feature 001 contract', async () => {
  const ordinary = await projectConflictErrors(undefined, [
    issue('attributes.size', 'Choose a configured value.', 'ATTRIBUTE_VALUE_INVALID'),
    issue('attributes.material', 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'),
    issue('sku', 'SKU belongs to another logical variant.', 'SKU_CONFLICT'),
  ]);
  assert.deepEqual(ordinary.map((error) => ({ path: error.path, reason: error.reason, message: error.message })), [
    { path: ['attributes'], reason: 'ATTRIBUTE_VALUE_INVALID', message: 'A catalog characteristic conflicts with this change.' },
    { path: ['attributes'], reason: 'INCOMPLETE_PUBLICATION', message: 'A catalog characteristic conflicts with this change.' },
    { path: ['sku'], reason: 'SKU_CONFLICT', message: 'SKU belongs to another logical variant.' },
  ]);
});

test('missing actors and repeated hidden references produce one generic field error without protected data', async () => {
  const [error] = await projectConflictErrors({ requestContext: { get: () => ({ state: {} }) } }, [{
    ...issue('attributes.secret', 'Private saved value', 'ATTRIBUTE_DEFINITION_CONFLICT'),
    references: [
      { uid: 'plugin::commerce.product', documentId: 'synthetic-private-id', field: 'attributes' },
      { uid: 'plugin::commerce.product', documentId: 'synthetic-private-id-2', field: 'attributes' },
    ],
  }]);
  assert.equal(error.message, 'A saved catalog record conflicts with this change.');
  assert.deepEqual(error.path, ['attributes']);
  assert.equal(JSON.stringify(error).includes('secret'), false);
  assert.equal(JSON.stringify(error).includes('Private saved value'), false);
  assert.equal(JSON.stringify(error).includes('synthetic-private-id'), false);
  const unreferenced = await projectConflictErrors(undefined, [
    issue('documentId', 'Saved record private id.', 'RELATIONSHIP_CONFLICT'),
    issue('documentId', 'Another saved record private id.', 'RELATIONSHIP_CONFLICT'),
  ]);
  assert.equal(unreferenced.length, 2);
  assert.deepEqual(unreferenced.map((item) => item.message), ['Saved record private id.', 'Another saved record private id.']);
});


test('hidden definition keys collapse at the attributes root; readable definition feedback remains actionable', async () => {
  const strapi = {
    requestContext: { get: () => ({ state: { userAbility: {} } }) },
    documents: () => ({ findOne: async (params: Record<string, unknown>) => ({
      documentId: params.documentId, key: params.documentId === 'visible' ? 'size' : 'secret',
      valueType: 'string', required: true, allowedValues: null,
    }) }),
    plugin: () => ({ service: () => ({ create: () => ({
      can: (_action: string, row?: unknown, field?: string) =>
        (row as { documentId: string }).documentId === 'visible' || field !== 'key',
      sanitizeOutput: async (row: unknown) => row as Record<string, unknown>,
    }) }) }),
  };
  const errors = await projectConflictErrors(strapi, [
    { ...issue('attributes.secret', 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'), attributeDefinitionId: 'hidden' },
    { ...issue('attributes.secret2', 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'), attributeDefinitionId: 'hidden2' },
    { ...issue('attributes.size', 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'), attributeDefinitionId: 'visible' },
  ]);
  assert.equal(errors.length, 2);
  assert.deepEqual(errors[0].path, ['attributes']);
  assert.deepEqual(errors[1].path, ['attributes', 'size']);
  assert.equal(JSON.stringify(errors).includes('secret'), false);
  assert.equal(JSON.stringify(errors).includes('hidden'), false);
  const cross = await projectConflictErrors(undefined, ['secret', 'secret2'].map((key) => ({
    ...issue(`attributes.${key}`, 'Conflict.', 'ATTRIBUTE_DEFINITION_CONFLICT'),
    references: [{ uid: 'plugin::commerce.product', documentId: 'protected-row', field: 'attributes' }],
  })));
  assert.equal(cross.length, 1);
  assert.deepEqual(cross[0].path, ['attributes']);
  assert.equal(JSON.stringify(cross).includes('secret'), false);
});
