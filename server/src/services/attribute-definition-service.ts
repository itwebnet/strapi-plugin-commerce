import { validateDefinitionCandidate, validateAttributeMap, type AttributeDefinition, type AttributeLevel } from './attribute-validation';
import { issue } from './errors';

export type StoredMap = { documentId: string; attributes?: unknown; uid?: string; status?: 'draft' | 'published' };

export function validateDefinitionSave(candidate: AttributeDefinition, definitions: AttributeDefinition[], affected: StoredMap[]) {
  const errors = validateDefinitionCandidate(candidate, definitions);
  if (!['category', 'product', 'variant'].includes(candidate.level) || !['string', 'integer', 'number', 'boolean'].includes(candidate.valueType) || typeof candidate.required !== 'boolean') {
    errors.push(issue('definition', 'Level, value type and requiredness must use supported types.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
  }
  const previous = candidate.documentId ? definitions.find((definition) => definition.documentId === candidate.documentId) : undefined;
  const sameIdentity = previous && previous.categoryId === candidate.categoryId && previous.level === candidate.level && previous.key === candidate.key;
  const requiresNewValue = candidate.required && (!sameIdentity || !previous?.required);
  const prospective = [...definitions.filter((definition) => !candidate.documentId || definition.documentId !== candidate.documentId), candidate];
  for (const record of affected) {
    const map = record.attributes;
    const exists = Boolean(map && typeof map === 'object' && !Array.isArray(map) && Object.hasOwn(map, candidate.key));
    if (requiresNewValue && !exists) {
      errors.push({ ...issue(`attributes.${candidate.key}`, 'A saved catalog record is missing this newly required value.', 'ATTRIBUTE_DEFINITION_CONFLICT'),
        references: record.uid ? [{ uid: record.uid, documentId: record.documentId, field: 'attributes', status: record.status }] : undefined });
    }
    errors.push(...validateAttributeMap(map, prospective, candidate.categoryId, candidate.level as AttributeLevel, false).map((error) => ({
      ...error, reason: 'ATTRIBUTE_DEFINITION_CONFLICT',
      references: record.uid ? [{ uid: record.uid, documentId: record.documentId, field: 'attributes', status: record.status }] : undefined,
    })));
  }
  return errors;
}

export function validateDefinitionDelete(candidate: AttributeDefinition, maps: StoredMap[]) {
  return maps.some((record) => record.attributes && typeof record.attributes === 'object' &&
    Object.hasOwn(record.attributes, candidate.key))
    ? [issue('key', 'Definition is referenced by stored catalog values.', 'ATTRIBUTE_DEFINITION_CONFLICT')] : [];
}
