import test from 'node:test';
import assert from 'node:assert/strict';
import { orderCategorySiblings, nextCategorySortOrder, placeCategory, validateCategoryHierarchy, validateCategoryDelete } from '../../server/src/services/category-service';
import { normalizeCategoryParentDocumentId } from '../../server/src/services/catalog-integrity';
import { eligibleCategoryChain } from '../../server/src/services/public-catalog';
import { projectCategory } from '../../server/src/services/public-catalog';
import { definitions } from './fixtures/catalog';

type Category = { documentId: string; parentDocumentId: string | null; sortOrder?: number; publishedAt?: string | null };

const roots: Category[] = [
  { documentId: 'root-z', parentDocumentId: null },
  { documentId: 'root-b', parentDocumentId: null, sortOrder: 0 },
  { documentId: 'root-a', parentDocumentId: null, sortOrder: 0 },
  { documentId: 'child', parentDocumentId: 'root-a', sortOrder: 1 },
];

test('legacy roots sort as rank zero then documentId and destination insertion appends', () => {
  assert.deepEqual(orderCategorySiblings(roots, null).map((row) => row.documentId), ['root-a', 'root-b', 'root-z']);
  assert.deepEqual(orderCategorySiblings(roots, 'root-a').map((row) => row.documentId), ['child']);
});

test('legacy Category snapshots without hierarchy fields remain valid roots', () => {
  const legacy = [
    { documentId: 'legacy-b', name: 'B', attributes: {} },
    { documentId: 'legacy-a', name: 'A', attributes: {} },
  ];
  assert.deepEqual(orderCategorySiblings(legacy, null).map((row) => row.documentId), ['legacy-a', 'legacy-b']);
  assert.equal(validateCategoryHierarchy(legacy, legacy[0]).length, 0);
  const dto = projectCategory({ ...legacy[0], slug: 'legacy-a' } as any) as any;
  assert.deepEqual(Object.keys(dto).sort(), ['attributes', 'documentId', 'media', 'name', 'slug']);
  assert.equal('parentDocumentId' in dto, false);
  assert.equal('sortOrder' in dto, false);
});

test('hierarchy validation rejects absent parents, self-parenting, and direct or transitive cycles', () => {
  assert.equal(validateCategoryHierarchy(roots, { documentId: 'new', parentDocumentId: 'missing' }).length, 1);
  assert.equal(validateCategoryHierarchy(roots, { documentId: 'root-a', parentDocumentId: 'root-a' }).length, 1);
  assert.equal(validateCategoryHierarchy(roots, { documentId: 'root-a', parentDocumentId: 'child' }).length, 1);
  assert.deepEqual(validateCategoryHierarchy(roots, { documentId: 'new', parentDocumentId: 'root-a' }), []);
});

test('draft and published graph snapshots are validated independently', () => {
  const draft: Category[] = [
    { documentId: 'parent', parentDocumentId: null },
    { documentId: 'child', parentDocumentId: 'parent' },
  ];
  const published: Category[] = [
    { documentId: 'parent', parentDocumentId: null, publishedAt: 'now' },
    { documentId: 'child', parentDocumentId: null, publishedAt: 'now' },
  ];
  assert.deepEqual(validateCategoryHierarchy(draft, draft[1]), []);
  assert.deepEqual(validateCategoryHierarchy(published, published[1]), []);
  assert.equal(validateCategoryHierarchy(published, { documentId: 'child', parentDocumentId: 'parent', publishedAt: 'now' },
    { requirePublishedAncestors: true }).length, 0);
  assert.equal(validateCategoryHierarchy([{ documentId: 'parent', parentDocumentId: null }, published[1]],
    { documentId: 'child', parentDocumentId: 'parent', publishedAt: 'now' },
    { requirePublishedAncestors: true }).length, 1);
});

test('draft-only moves do not alter published placement and ancestor unpublish/republish changes only effective visibility', () => {
  const draft: Category[] = [
    { documentId: 'old-parent', parentDocumentId: null },
    { documentId: 'new-parent', parentDocumentId: null },
    { documentId: 'child', parentDocumentId: 'new-parent' },
  ];
  const published: Category[] = [
    { documentId: 'old-parent', parentDocumentId: null, publishedAt: 'now' },
    { documentId: 'new-parent', parentDocumentId: null, publishedAt: 'now' },
    { documentId: 'child', parentDocumentId: 'old-parent', publishedAt: 'now' },
  ];
  assert.equal(validateCategoryHierarchy(draft, draft[2]).length, 0);
  assert.equal(validateCategoryHierarchy(published, published[2], { requirePublishedAncestors: true }).length, 0);
  const projected = (parentPublished: boolean) => new Map([
    ['old-parent', { documentId: 'old-parent', name: 'Old', slug: 'old', attributes: {}, publishedAt: parentPublished ? 'now' : null }],
    ['child', { documentId: 'child', name: 'Child', slug: 'child', attributes: {}, parentDocumentId: 'old-parent', publishedAt: 'now' }],
  ]);
  const child = projected(false).get('child')!;
  assert.equal(eligibleCategoryChain(child, projected(false), definitions), false);
  assert.equal(child.publishedAt, 'now');
  assert.equal(eligibleCategoryChain(child, projected(true), definitions), true);
});

test('parent identifiers accept logical strings and reject physical or malformed identifiers', () => {
  assert.equal(normalizeCategoryParentDocumentId(null), null);
  assert.equal(normalizeCategoryParentDocumentId('parent-doc'), 'parent-doc');
  assert.equal(normalizeCategoryParentDocumentId(12), undefined);
  assert.equal(normalizeCategoryParentDocumentId(' '), undefined);
});

test('same-parent reorder and subtree move update sibling ranks without rewriting descendants', () => {
  const rows: Category[] = [
    { documentId: 'a', parentDocumentId: null, sortOrder: 0 },
    { documentId: 'b', parentDocumentId: null, sortOrder: 1 },
    { documentId: 'child', parentDocumentId: 'a', sortOrder: 0 },
    { documentId: 'dest', parentDocumentId: null, sortOrder: 2 },
  ];
  const reordered = placeCategory(rows, 'b', null, 'a')!;
  assert.deepEqual(reordered.filter((row) => row.parentDocumentId === null).sort((a, b) => a.sortOrder - b.sortOrder)
    .map((row) => row.documentId), ['b', 'a', 'dest']);
  const moved = placeCategory(rows, 'a', 'dest')!;
  assert.equal(moved.find((row) => row.documentId === 'a')?.parentDocumentId, 'dest');
  assert.equal(moved.some((row) => row.documentId === 'child'), false);
  assert.equal(placeCategory(rows, 'a', 'child'), undefined);
});

test('delete blockers are limited to children, products, or definitions', () => {
  assert.equal(validateCategoryDelete({ children: 0, products: 0, definitions: 0 }).length, 0);
  for (const blocker of ['children', 'products', 'definitions'] as const) {
    assert.equal(validateCategoryDelete({ children: blocker === 'children' ? 1 : 0,
      products: blocker === 'products' ? 1 : 0, definitions: blocker === 'definitions' ? 1 : 0 }).length, 1);
  }
});

test('published validation never follows a draft fallback and rejects missing ancestors on publish', () => {
  const child = { documentId: 'child', parentDocumentId: 'parent', publishedAt: 'now' };
  const parent = { documentId: 'parent', parentDocumentId: 'grandparent', publishedAt: 'now' };
  const published = [child, parent];
  assert.deepEqual(validateCategoryHierarchy(published, child, { knownLogicalIds: new Set(['child', 'parent', 'grandparent']) }), []);
  assert.equal(validateCategoryHierarchy(published, child, { requirePublishedAncestors: true }).length, 1);
  assert.equal(validateCategoryHierarchy(published, child).length, 1);
});

test('cross-parent placement appends after sparse ranks without rewriting siblings', () => {
  const rows = [{ documentId: 'a', parentDocumentId: null, sortOrder: 4 },
    { documentId: 'b', parentDocumentId: null, sortOrder: 9 },
    { documentId: 'c', parentDocumentId: 'b', sortOrder: 25 }];
  assert.equal(nextCategorySortOrder(rows, null), 10);
  assert.equal(nextCategorySortOrder(rows, null, 'b'), 5);
  assert.deepEqual(placeCategory(rows, 'a', 'b'), [{ documentId: 'a', parentDocumentId: 'b', sortOrder: 26 }]);
  assert.equal(placeCategory(rows, 'a', 'b', 'c'), undefined);
});
