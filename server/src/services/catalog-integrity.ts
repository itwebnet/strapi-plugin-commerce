import { issue, type CatalogErrorItem } from './errors';
import { UIDS } from '../uids';

export type CatalogRecordKind = 'category' | 'product' | 'variant' | 'definition' | 'collection' | 'brand' | 'unknown';
export function classifyCatalogUid(uid: string): CatalogRecordKind {
  if (uid === UIDS.category) return 'category';
  if (uid === UIDS.product) return 'product';
  if (uid === UIDS.variant) return 'variant';
  if (uid === UIDS.definition) return 'definition';
  if (uid === UIDS.collection) return 'collection';
  if (uid === UIDS.brand) return 'brand';
  return 'unknown';
}

export type BrandValueOwner = { documentId: string; value: string; status?: string };

/** Stable locale-independent normalization shared by draft/published brand uniqueness checks. */
export function normalizeBrandValue(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().normalize('NFKC');
}

export function findBrandConflict(candidate: BrandValueOwner, owners: BrandValueOwner[]): BrandValueOwner | undefined {
  const normalized = normalizeBrandValue(candidate.value);
  if (!normalized) return undefined;
  return owners.find((owner) => owner.documentId !== candidate.documentId && normalizeBrandValue(owner.value) === normalized);
}

export function validateBrandFields(candidate: { name?: unknown; slug?: unknown }, publish: boolean): CatalogErrorItem[] {
  if (!publish) return [];
  const errors: CatalogErrorItem[] = [];
  if (typeof candidate.name !== 'string' || !normalizeBrandValue(candidate.name)) {
    errors.push(issue('name', 'A nonblank brand name is required for publication.', 'INCOMPLETE_PUBLICATION'));
  }
  if (typeof candidate.slug !== 'string' || !normalizeBrandValue(candidate.slug)) {
    errors.push(issue('slug', 'A nonblank brand slug is required for publication.', 'INCOMPLETE_PUBLICATION'));
  }
  return errors;
}

export type CatalogMediaKind = 'image' | 'video';
export function classifyMediaMime(mime: unknown): CatalogMediaKind | undefined {
  if (typeof mime !== 'string') return undefined;
  const normalized = mime.split(';', 1)[0].trim().toLowerCase();
  if (/^image\/[^/\s]+$/.test(normalized)) return 'image';
  if (/^video\/[^/\s]+$/.test(normalized)) return 'video';
  return undefined;
}

export type CatalogMediaFile = { id: number; mime?: string | null };
export function validateMediaFileKinds(files: CatalogMediaFile[], allowed: readonly CatalogMediaKind[]): Array<{ id: number; reason: 'missing-mime' | 'unsupported' | 'disallowed' }> {
  const errors: Array<{ id: number; reason: 'missing-mime' | 'unsupported' | 'disallowed' }> = [];
  for (const file of files) {
    if (typeof file.mime !== 'string' || !file.mime.trim()) {
      errors.push({ id: file.id, reason: 'missing-mime' });
      continue;
    }
    const kind = classifyMediaMime(file.mime);
    if (!kind) errors.push({ id: file.id, reason: 'unsupported' });
    else if (!allowed.includes(kind)) errors.push({ id: file.id, reason: 'disallowed' });
  }
  return errors;
}

function mediaId(value: unknown): number | undefined {
  const candidate = value && typeof value === 'object' && !Array.isArray(value) ? (value as any).id : value;
  if (typeof candidate === 'number' && Number.isSafeInteger(candidate) && candidate > 0) return candidate;
  if (typeof candidate === 'string' && /^[1-9][0-9]*$/.test(candidate)) {
    const parsed = Number(candidate);
    return Number.isSafeInteger(parsed) ? parsed : undefined;
  }
  return undefined;
}

function mediaIdList(value: unknown): number[] | undefined {
  if (value === null || value === undefined) return [];
  const items = Array.isArray(value) ? value : [value];
  const ids = items.map(mediaId);
  if (ids.some((id) => id === undefined)) return undefined;
  return [...new Set(ids as number[])];
}

/** Resolve a native media relation replacement or connect/disconnect payload, retaining existing order. */
export function resolveMediaAssociationIds(current: unknown, command: unknown): number[] | undefined {
  const currentIds = mediaIdList(current);
  if (!currentIds) return undefined;
  if (command === undefined) return currentIds;
  if (command === null) return [];
  if (Array.isArray(command) || typeof command !== 'object') return mediaIdList(command);
  const input = command as Record<string, unknown>;
  const hasSet = Object.hasOwn(input, 'set');
  const hasConnect = Object.hasOwn(input, 'connect');
  const hasDisconnect = Object.hasOwn(input, 'disconnect');
  if (!hasSet && !hasConnect && !hasDisconnect) return mediaIdList(command);
  if (hasSet) {
    if (hasConnect || hasDisconnect) return undefined;
    return mediaIdList(input.set);
  }
  const connect = mediaIdList(input.connect);
  const disconnect = mediaIdList(input.disconnect);
  if (!connect || !disconnect) return undefined;
  const removed = new Set(disconnect);
  const next = currentIds.filter((id) => !removed.has(id));
  for (const id of connect) if (!next.includes(id)) next.push(id);
  return next;
}

export type RelationTarget = { documentId?: string; id?: number | string; status?: string };
export type RelationValue = RelationTarget | string | number;
type RelationInput = RelationValue | RelationValue[];
export type RelationCommand = { connect?: RelationInput; disconnect?: RelationInput; set?: RelationInput } | RelationInput | null;

/** Category hierarchy parents are logical documentIds, never physical numeric row IDs. */
export function normalizeCategoryParentDocumentId(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) return undefined;
  return value;
}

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
