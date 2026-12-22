import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCategoryParentOptions, isCategoryParentTree, type CategoryParentTreeNode } from '../../admin/src/utils/category-parent-options';

const tree: CategoryParentTreeNode[] = [
  {
    documentId: 'women', name: 'Женская одежда', parentDocumentId: null, published: true,
    children: [{
      documentId: 'swimwear', name: 'Купальники', parentDocumentId: 'women', published: false,
      children: [
        { documentId: 'bikini', name: 'Бикини', parentDocumentId: 'swimwear', published: false, children: [] },
        { documentId: 'one-piece', name: 'Слитные купальники', parentDocumentId: 'swimwear', published: true, children: [] },
      ],
    }],
  },
  { documentId: 'men', name: 'Мужская одежда', parentDocumentId: null, published: true, children: [] },
];

test('builds full root-to-category labels for published and draft candidates', () => {
  const result = buildCategoryParentOptions(tree);
  assert.equal(result.hasExcludedCategory, false);
  assert.deepEqual(result.options.map(({ documentId, label }) => [documentId, label]), [
    ['women', 'Женская одежда'],
    ['swimwear', 'Женская одежда → Купальники'],
    ['bikini', 'Женская одежда → Купальники → Бикини'],
    ['one-piece', 'Женская одежда → Купальники → Слитные купальники'],
    ['men', 'Мужская одежда'],
  ]);
});

test('excludes the edited category and its complete descendant branch', () => {
  const result = buildCategoryParentOptions(tree, 'swimwear');
  assert.equal(result.hasExcludedCategory, true);
  assert.deepEqual(result.options.map(({ documentId }) => documentId), ['women', 'men']);
});

test('reports when an edited category is missing so the caller can fail closed', () => {
  const result = buildCategoryParentOptions(tree, 'missing');
  assert.equal(result.hasExcludedCategory, false);
  assert.deepEqual(result.options.map(({ documentId }) => documentId), ['women', 'swimwear', 'bikini', 'one-piece', 'men']);
});

test('empty trees return no synthetic parent choice', () => {
  assert.deepEqual(buildCategoryParentOptions([]), { options: [], hasExcludedCategory: false });
});

test('rejects incomplete or inconsistent trees instead of treating them as candidate sources', () => {
  assert.equal(isCategoryParentTree(tree), true);
  assert.equal(isCategoryParentTree([{ documentId: 'root', name: 'Root', parentDocumentId: 'missing', published: true, children: [] }]), false);
  assert.equal(isCategoryParentTree([{ documentId: 'root', name: 'Root', parentDocumentId: null, published: true }]), false);
});


test('accepts unnamed draft nodes and preserves readable paths and exclusions', () => {
  const unnamed: CategoryParentTreeNode[] = [{ documentId: 'draft', name: null, parentDocumentId: null, published: false, children: [{ documentId: 'child', name: 'Child', parentDocumentId: 'draft', published: false, children: [] }] }];
  assert.equal(isCategoryParentTree(unnamed), true);
  assert.deepEqual(buildCategoryParentOptions(unnamed).options, [{ documentId: 'draft', label: '(Untitled)' }, { documentId: 'child', label: '(Untitled) → Child' }]);
  assert.deepEqual(buildCategoryParentOptions(unnamed, 'draft').options, []);
  assert.equal(isCategoryParentTree([{ ...unnamed[0], name: 123 }]), false);
  assert.equal(isCategoryParentTree([{ ...unnamed[0], name: undefined }]), false);
});
