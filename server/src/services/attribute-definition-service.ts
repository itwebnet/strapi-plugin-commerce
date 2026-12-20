import { validateDefinitionCandidate, validateAttributeMap, type AttributeDefinition, type AttributeLevel } from './attribute-validation';
import { issue } from './errors';

export type StoredMap = { documentId: string; attributes?: unknown };

export function validateDefinitionSave(candidate: AttributeDefinition, definitions: AttributeDefinition[], affected: StoredMap[]) {
  const errors = validateDefinitionCandidate(candidate, definitions);
  if (!['category', 'product', 'variant'].includes(candidate.level) || !['string', 'integer', 'number', 'boolean'].includes(candidate.valueType) || typeof candidate.required !== 'boolean') {
    errors.push(issue('definition', 'Level, value type and requiredness must use supported types.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  }
  for (const record of affected) {
    const map = record.attributes;
    const exists = Boolean(map && typeof map === 'object' && !Array.isArray(map) && Object.hasOwn(map, candidate.key));
    if (candidate.required && !exists) {
      errors.push(issue(`attributes.${candidate.key}`, `Required value is missing from ${record.documentId}.`, 'ATTRIBUTE_DEFINITION_CONFLICT'));
    } else if (exists) {
      errors.push(...validateAttributeMap(map, [candidate], candidate.categoryId, candidate.level as AttributeLevel, false));
    }
  }
  return errors;
}

export function validateDefinitionDelete(candidate: AttributeDefinition, maps: StoredMap[]) {
  return maps.some((record) => record.attributes && typeof record.attributes === 'object' &&
    Object.hasOwn(record.attributes, candidate.key))
    ? [issue('key', 'Definition is referenced by stored catalog values.', 'ATTRIBUTE_DEFINITION_CONFLICT')] : [];
}
