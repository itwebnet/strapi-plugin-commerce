import { findSkuConflict, type SkuOwner } from './catalog-integrity';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { issue } from './errors';

export function validateVariant(candidate: Record<string, any>, owners: SkuOwner[], definitions: AttributeDefinition[], categoryId: string, publish: boolean) {
  const errors = validateCommercial(candidate, publish);
  if (typeof candidate.sku === 'string') {
    const conflict = findSkuConflict({ documentId: candidate.documentId ?? '__new__', sku: candidate.sku }, owners);
    if (conflict) errors.push(issue('sku', 'SKU belongs to another logical variant.', 'SKU_CONFLICT'));
  }
  errors.push(...validateAttributeMap(candidate.attributes ?? {}, definitions, categoryId, 'variant', publish));
  return errors;
}
