import { issue } from './errors';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { normalizeCategoryParentDocumentId } from './catalog-integrity';

export type CategoryHierarchySnapshot = {
  documentId: string;
  parentDocumentId?: string | null;
  sortOrder?: number | null;
  publishedAt?: string | null;
};

/** Stable sibling order for legacy snapshots and duplicate manual ranks. */
export function orderCategorySiblings<T extends CategoryHierarchySnapshot>(rows: readonly T[], parentDocumentId: string | null): T[] {
  return rows.filter((row) => (row.parentDocumentId ?? null) === parentDocumentId)
    .slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.documentId.localeCompare(b.documentId));
}

/** Append after the highest existing rank, including legacy rank zero. */
export function nextCategorySortOrder(rows: readonly CategoryHierarchySnapshot[], parentDocumentId: string | null, excludedId?: string): number {
  return rows.filter((row) => row.documentId !== excludedId && (row.parentDocumentId ?? null) === parentDocumentId)
    .reduce((max, row) => Math.max(max, row.sortOrder ?? 0), -1) + 1;
}

/** Compute only draft sibling placement changes; descendants retain their logical parent. */
export function placeCategory<T extends CategoryHierarchySnapshot>(
  rows: readonly T[], documentId: string, parentDocumentId: string | null, beforeSiblingDocumentId?: string,
): Array<T & { sortOrder: number }> | undefined {
  const moving = rows.find((row) => row.documentId === documentId);
  if (!moving) return undefined;
  const candidate = { ...moving, parentDocumentId };
  if (validateCategoryHierarchy(rows, candidate).length) return undefined;
  const sourceParent = moving.parentDocumentId ?? null;
  if (sourceParent !== parentDocumentId) {
    if (beforeSiblingDocumentId !== undefined) return undefined;
    const appended = { ...candidate, sortOrder: nextCategorySortOrder(rows, parentDocumentId, documentId) };
    return validateCategoryHierarchy(rows, appended).length ? undefined : [appended];
  }
  const source = orderCategorySiblings(rows, sourceParent).filter((row) => row.documentId !== documentId);
  const destination = source;
  let insertion = destination.length;
  if (beforeSiblingDocumentId !== undefined) {
    insertion = destination.findIndex((row) => row.documentId === beforeSiblingDocumentId);
    if (insertion < 0 || beforeSiblingDocumentId === documentId) return undefined;
  }
  const next = [...destination];
  next.splice(insertion, 0, candidate);
  const updates = new Map<string, T & { sortOrder: number }>();
  for (const [index, row] of next.entries()) updates.set(row.documentId, { ...row, parentDocumentId, sortOrder: index });
  return [...updates.values()];
}

/** Validate one candidate against a complete logical snapshot of a single graph. */
export function validateCategoryHierarchy(
  snapshots: readonly CategoryHierarchySnapshot[],
  candidate: CategoryHierarchySnapshot,
  options: { requirePublishedAncestors?: boolean; knownLogicalIds?: ReadonlySet<string> } = {},
) {
  const errors = [] as ReturnType<typeof issue>[];
  const rows = new Map(snapshots.map((row) => [row.documentId, row]));
  rows.set(candidate.documentId, candidate);
  const parentId = normalizeCategoryParentDocumentId(candidate.parentDocumentId);
  if (parentId === undefined) {
    errors.push(issue('parentDocumentId', 'Category parent is unavailable.', 'RELATIONSHIP_CONFLICT'));
    return errors;
  }
  if (parentId !== null && parentId === candidate.documentId) {
    errors.push(issue('parentDocumentId', 'A category cannot be its own parent.', 'RELATIONSHIP_CONFLICT'));
    return errors;
  }
  if (candidate.sortOrder !== undefined && candidate.sortOrder !== null &&
    (!Number.isSafeInteger(candidate.sortOrder) || candidate.sortOrder < 0 || candidate.sortOrder > 2147483647)) {
    errors.push(issue('sortOrder', 'Category order must be a nonnegative integer.', 'ATTRIBUTE_VALUE_INVALID'));
  }
  const seen = new Set([candidate.documentId]);
  let current = parentId;
  while (current !== null) {
    if (seen.has(current)) {
      errors.push(issue('parentDocumentId', 'Category hierarchy cannot contain a cycle.', 'RELATIONSHIP_CONFLICT'));
      break;
    }
    seen.add(current);
    const ancestor = rows.get(current);
    if (!ancestor) {
      // A published ancestor can be absent after Unpublish. Stop here;
      // never traverse its draft placement in the published graph.
      if (options.requirePublishedAncestors || !options.knownLogicalIds?.has(current)) {
        errors.push(issue('parentDocumentId', 'Category ancestor is unavailable.',
          options.requirePublishedAncestors ? 'INCOMPLETE_PUBLICATION' : 'RELATIONSHIP_CONFLICT'));
      }
      break;
    }
    if (options.requirePublishedAncestors && !ancestor.publishedAt) {
      errors.push(issue('parentDocumentId', 'Every category ancestor must be published.', 'INCOMPLETE_PUBLICATION'));
      break;
    }
    current = ancestor.parentDocumentId ?? null;
  }
  return errors;
}

export function validateCategoryDelete(counts: { children: number; products: number; definitions: number }) {
  return counts.children || counts.products || counts.definitions
    ? [issue('documentId', 'Category has dependent catalog records and cannot be deleted.', 'RELATIONSHIP_CONFLICT')]
    : [];
}

export function validateCategory(candidate: Record<string, unknown>, definitions: AttributeDefinition[], documentId: string, complete: boolean) {
  const errors = [] as ReturnType<typeof issue>[];
  if (candidate.name !== undefined && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'Must be a nonblank string.', 'ATTRIBUTE_VALUE_INVALID'));
  if (complete && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'A nonblank category name is required.', 'INCOMPLETE_PUBLICATION'));
  errors.push(...validateAttributeMap(candidate.attributes, definitions, documentId, 'category', complete));
  return errors;
}
