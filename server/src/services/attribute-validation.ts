import { issue } from './errors';
import type { CatalogErrorItem } from './errors';

export type AttributeLevel = 'category' | 'product' | 'variant';
export type AttributeType = 'string' | 'integer' | 'number' | 'boolean';
export type AttributeDefinition = {
  documentId?: string;
  categoryId: string;
  key: string;
  level: AttributeLevel;
  valueType: AttributeType;
  required: boolean;
};

const KEY = /^[A-Za-z][A-Za-z0-9_]*$/;
const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);

/** The native Content Manager JSON editor sends the entire map as JSON text.
 * Decode that representation once; the strict map/value validator still
 * rejects malformed JSON, non-object roots and invalid nested values. */
export function decodeAttributeMapInput(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function validateAttributeMap(
  values: unknown,
  definitions: AttributeDefinition[],
  categoryId: string,
  level: AttributeLevel,
  complete: boolean,
  path = 'attributes',
): CatalogErrorItem[] {
  const errors: CatalogErrorItem[] = [];
  if (values === undefined && !complete) return errors;
  if (values === undefined) values = {};
  if (values === null || typeof values !== 'object' || Array.isArray(values)) {
    return [issue(path, 'Must be a JSON object.', 'ATTRIBUTE_VALUE_INVALID')];
  }

  const map = values as Record<string, unknown>;
  const ownDefinitions = definitions.filter((d) => d.categoryId === categoryId && d.level === level);
  const byKey = new Map(ownDefinitions.map((d) => [d.key, d]));
  for (const [key, value] of Object.entries(map)) {
    const field = `${path}.${key}`;
    if (unsafeKeys.has(key) || !KEY.test(key)) {
      errors.push(issue(field, 'Attribute key is unsafe or malformed.', 'ATTRIBUTE_VALUE_INVALID'));
      continue;
    }
    const definition = byKey.get(key);
    if (!definition) {
      errors.push(issue(field, 'No definition exists for this key at this level.', 'ATTRIBUTE_VALUE_INVALID'));
      continue;
    }
    if (value === null || Array.isArray(value) || (typeof value === 'object' && value !== null)) {
      errors.push(issue(field, 'Nested values and null are not supported.', 'ATTRIBUTE_VALUE_INVALID'));
      continue;
    }
    const valid = definition.valueType === 'string'
      ? typeof value === 'string'
      : definition.valueType === 'boolean'
        ? typeof value === 'boolean'
        : definition.valueType === 'integer'
          ? typeof value === 'number' && Number.isSafeInteger(value)
          : typeof value === 'number' && Number.isFinite(value);
    if (!valid) errors.push(issue(field, `Value must be ${definition.valueType}.`, 'ATTRIBUTE_VALUE_INVALID'));
    else if (definition.required && typeof value === 'string' && value.length === 0) {
      errors.push(issue(field, 'Required string must not be empty.', 'ATTRIBUTE_VALUE_INVALID'));
    }
  }

  if (complete) {
    for (const definition of ownDefinitions) {
      if (definition.required && !Object.hasOwn(map, definition.key)) {
        errors.push(issue(`${path}.${definition.key}`, 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'));
      }
    }
  }
  return errors;
}

export function validateDefinitionCandidate(
  candidate: AttributeDefinition,
  allDefinitions: AttributeDefinition[],
): CatalogErrorItem[] {
  const errors: CatalogErrorItem[] = [];
  if (!KEY.test(candidate.key) || unsafeKeys.has(candidate.key)) {
    errors.push(issue('key', 'Key must match [A-Za-z][A-Za-z0-9_]*.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  }
  const duplicate = allDefinitions.some((d) => d.documentId !== candidate.documentId &&
    d.categoryId === candidate.categoryId && d.level === candidate.level && d.key === candidate.key);
  if (duplicate) errors.push(issue('key', 'Definition tuple already exists.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  return errors;
}
