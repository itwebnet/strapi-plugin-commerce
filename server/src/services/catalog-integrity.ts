import { issue, type CatalogErrorItem } from './errors';

export type RelationTarget = { documentId?: string; id?: number | string; status?: string };
export type RelationCommand = { connect?: RelationTarget[]; disconnect?: RelationTarget[]; set?: RelationTarget[] } | RelationTarget | null;

export function relationTargets(input: RelationCommand): RelationTarget[] {
  if (input === null) return [];
  if (Array.isArray(input)) return input;
  if (typeof input !== 'object') return [];
  const command = input as Exclude<RelationCommand, null>;
  const hasCommands = 'connect' in command || 'disconnect' in command || 'set' in command;
  if (!hasCommands) return [command as RelationTarget];
  const sets = command.set ?? [];
  const connects = command.connect ?? [];
  if (sets.length && connects.length) return [...sets, ...connects];
  return sets.length ? sets : connects;
}

export function resolveLogicalTarget(target: RelationTarget, physicalToDocument: Map<string, string>): string | undefined {
  if (target.documentId) return target.documentId;
  if (target.id !== undefined) return physicalToDocument.get(String(target.id));
  return undefined;
}

export function validateRelationCandidate(
  currentDocumentId: string | undefined,
  command: RelationCommand,
  physicalToDocument: Map<string, string>,
  field: string,
  required: boolean,
): { target?: string; errors: CatalogErrorItem[] } {
  const errors: CatalogErrorItem[] = [];
  const targets = relationTargets(command);
  const resolved = targets.map((target) => resolveLogicalTarget(target, physicalToDocument));
  const unique = [...new Set(resolved.filter((value): value is string => Boolean(value)))];
  if (resolved.some((value) => !value) || unique.length > 1) {
    errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
  }
  const target = unique[0] ?? (command === null || (typeof command === 'object' && 'set' in command) ? undefined : currentDocumentId);
  if (required && !target) errors.push(issue(field, 'A logical parent is required.', 'RELATIONSHIP_CONFLICT'));
  return { target, errors };
}

export type Snapshot = { documentId: string; published?: boolean; parentId?: string; complete?: boolean };
export function canReparent(snapshots: Snapshot[], nextParentId: string): CatalogErrorItem[] {
  return snapshots.some((entry) => entry.published && entry.parentId !== nextParentId)
    ? [issue('parent', 'Unpublish the child before changing its logical parent.', 'RELATIONSHIP_CONFLICT')] : [];
}

export function hasCompleteStoredVariant(variants: Snapshot[]): boolean {
  return variants.some((variant) => variant.complete === true);
}

export function validateRetainedProductVariant(productPublished: boolean, remaining: Snapshot[]): CatalogErrorItem[] {
  return productPublished && !hasCompleteStoredVariant(remaining)
    ? [issue('variants', 'A retained published product must keep a complete stored variant.', 'INCOMPLETE_PUBLICATION')] : [];
}

export type SkuOwner = { documentId: string; sku: string };
export function findSkuConflict(candidate: SkuOwner, owners: SkuOwner[]): SkuOwner | undefined {
  return owners.find((owner) => owner.documentId !== candidate.documentId && owner.sku === candidate.sku);
}
