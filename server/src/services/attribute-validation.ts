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
  displayName?: string | null;
  allowedValues?: unknown;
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
  const definitionIssue = (definition: AttributeDefinition, field: string, message: string, reason: string): CatalogErrorItem => ({
    ...issue(field, message, reason), attributeDefinitionId: definition.documentId ?? null,
  });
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
      errors.push(definitionIssue(definition, field, 'Nested values and null are not supported.', 'ATTRIBUTE_VALUE_INVALID'));
      continue;
    }
    const valid = definition.valueType === 'string'
      ? typeof value === 'string'
      : definition.valueType === 'boolean'
        ? typeof value === 'boolean'
        : definition.valueType === 'integer'
          ? typeof value === 'number' && Number.isSafeInteger(value)
          : typeof value === 'number' && Number.isFinite(value);
    if (!valid) errors.push(definitionIssue(definition, field, `Value must be ${definition.valueType}.`, 'ATTRIBUTE_VALUE_INVALID'));
    else if (definition.required && typeof value === 'string' && value.length === 0) {
      errors.push(definitionIssue(definition, field, 'Required string must not be empty.', 'ATTRIBUTE_VALUE_INVALID'));
    } else if (Array.isArray(definition.allowedValues) && !definition.allowedValues.some((option) => option === value)) {
      errors.push(definitionIssue(definition, field, 'Choose a configured value.', 'ATTRIBUTE_VALUE_INVALID'));
    }
  }

  if (complete) {
    for (const definition of ownDefinitions) {
      if (definition.required && !Object.hasOwn(map, definition.key)) {
        errors.push(definitionIssue(definition, `${path}.${definition.key}`, 'Required attribute is missing.', 'INCOMPLETE_PUBLICATION'));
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
  if (candidate.displayName != null && typeof candidate.displayName !== 'string') {
    errors.push(issue('displayName', 'Display name must be text.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  }
  if (candidate.allowedValues != null) {
    if (!Array.isArray(candidate.allowedValues)) {
      errors.push(issue('allowedValues', 'Allowed values must be a list.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
    } else {
      for (const value of candidate.allowedValues) {
        const valid = candidate.valueType === 'string' ? typeof value === 'string'
          : candidate.valueType === 'boolean' ? typeof value === 'boolean'
            : candidate.valueType === 'integer' ? typeof value === 'number' && Number.isSafeInteger(value)
              : typeof value === 'number' && Number.isFinite(value);
        if (!valid) {
          errors.push(issue('allowedValues', `Every allowed value must be ${candidate.valueType}.`, 'ATTRIBUTE_DEFINITION_CONFLICT'));
          break;
        }
      }
    }
  }
  const duplicate = allDefinitions.some((d) => d.documentId !== candidate.documentId &&
    d.categoryId === candidate.categoryId && d.level === candidate.level && d.key === candidate.key);
  if (duplicate) errors.push(issue('key', 'Definition tuple already exists.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  return errors;
}
