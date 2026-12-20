import { canReparent, hasCompleteStoredVariant, type Snapshot } from './catalog-integrity';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { issue } from './errors';

export function validateProduct(candidate: Record<string, any>, snapshots: Snapshot[], definitions: AttributeDefinition[], categoryId: string, publish: boolean) {
  const errors = [] as ReturnType<typeof issue>[];
  if (candidate.name !== undefined && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'Must not be blank.', 'ATTRIBUTE_VALUE_INVALID'));
  if (publish && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'A nonblank product name is required.', 'INCOMPLETE_PUBLICATION'));
  errors.push(...validateAttributeMap(candidate.attributes, definitions, categoryId, 'product', publish));
  if (publish && !hasCompleteStoredVariant(candidate.variants ?? [])) errors.push(issue('variants', 'Product publication requires one complete stored variant.', 'INCOMPLETE_PUBLICATION'));
  if (snapshots.length) errors.push(...canReparent(snapshots, categoryId));
  return errors;
}
