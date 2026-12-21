import { issue, type CatalogErrorItem } from './errors';
import { UIDS } from '../uids';

export type CatalogRecordKind = 'category' | 'product' | 'variant' | 'definition' | 'collection' | 'unknown';
export function classifyCatalogUid(uid: string): CatalogRecordKind {
  if (uid === UIDS.category) return 'category';
  if (uid === UIDS.product) return 'product';
  if (uid === UIDS.variant) return 'variant';
  if (uid === UIDS.definition) return 'definition';
  if (uid === UIDS.collection) return 'collection';
  return 'unknown';
}

export type RelationTarget = { documentId?: string; id?: number | string; status?: string };
export type RelationValue = RelationTarget | string | number;
type RelationInput = RelationValue | RelationValue[];
export type RelationCommand = { connect?: RelationInput; disconnect?: RelationInput; set?: RelationInput } | RelationInput | null;

function relationValueList(value: RelationInput | null | undefined): RelationValue[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

export function relationTargets(input: RelationCommand): RelationValue[] {
  if (input === null) return [];
  if (Array.isArray(input)) return input;
  if (typeof input !== 'object') return [input as RelationTarget];
  const command: any = input;
  const hasCommands = 'connect' in command || 'disconnect' in command || 'set' in command;
  if (!hasCommands) return [command as RelationTarget];
  return [...relationValueList(command.set), ...relationValueList(command.connect), ...relationValueList(command.disconnect)];
}

export function resolveLogicalTarget(target: RelationValue, physicalToDocument: Map<string, string>): string | undefined {
  if (typeof target === 'string') return physicalToDocument.get(target) ?? target;
  if (typeof target === 'number') return physicalToDocument.get(String(target));
  if (!target || typeof target !== 'object') return undefined;
  if (target.documentId) {
    if (target.id !== undefined && physicalToDocument.get(String(target.id)) !== target.documentId) return undefined;
    return target.documentId;
  }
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
  if (command === undefined) return { target: currentDocumentId, errors: required && !currentDocumentId ? [issue(field, 'A logical parent is required.', 'RELATIONSHIP_CONFLICT')] : errors };
  const object = command && typeof command === 'object' && !Array.isArray(command) ? command as any : undefined;
  const hasCommands = Boolean(object && ('connect' in object || 'disconnect' in object || 'set' in object));
  if (hasCommands && object.set !== undefined && (object.connect !== undefined || object.disconnect !== undefined)) {
    errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
    return { target: undefined, errors };
  }
  const targetList = (items: RelationInput | null | undefined): { values: string[]; invalid: boolean } => {
    const resolved = relationValueList(items).map((item) => resolveLogicalTarget(item, physicalToDocument));
    return { values: resolved.filter((value): value is string => Boolean(value)), invalid: resolved.some((value) => !value) };
  };
  let target: string | undefined;
  if (command === null) {
    target = undefined;
  } else if (hasCommands && object.set !== undefined) {
    const set = targetList(object.set);
    const unique = [...new Set(set.values)];
    if (set.invalid || unique.length > 1) errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
    target = unique[0];
  } else if (hasCommands) {
    const disconnect = targetList(object.disconnect);
    const connect = targetList(object.connect);
    const disconnectIds = [...new Set(disconnect.values)];
    const connectIds = [...new Set(connect.values)];
    if (disconnect.invalid || connect.invalid || disconnectIds.length > 1 || connectIds.length > 1 ||
      (disconnectIds.length > 0 && currentDocumentId && disconnectIds.some((id) => id !== currentDocumentId))) {
      errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
    } else {
      target = connectIds[0] ?? (disconnectIds.includes(currentDocumentId ?? '') ? undefined : currentDocumentId);
    }
  } else if (Array.isArray(command)) {
    const resolved = targetList(command);
    const unique = [...new Set(resolved.values)];
    if (resolved.invalid || unique.length > 1) errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
    target = unique[0];
  } else {
    target = resolveLogicalTarget(command as RelationTarget, physicalToDocument);
    if (!target) errors.push(issue(field, 'Relation payload has an unknown or conflicting logical target.', 'RELATIONSHIP_CONFLICT'));
  }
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
