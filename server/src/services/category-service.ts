import { issue } from './errors';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';

export function validateCategory(candidate: Record<string, unknown>, definitions: AttributeDefinition[], documentId: string, complete: boolean) {
  const errors = [] as ReturnType<typeof issue>[];
  if (candidate.name !== undefined && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'Must be a nonblank string.', 'ATTRIBUTE_VALUE_INVALID'));
  if (complete && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'A nonblank category name is required.', 'INCOMPLETE_PUBLICATION'));
  errors.push(...validateAttributeMap(candidate.attributes ?? {}, definitions, documentId, 'category', complete));
  return errors;
}
