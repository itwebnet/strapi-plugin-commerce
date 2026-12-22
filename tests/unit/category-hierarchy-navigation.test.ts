import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryHierarchyListPath, categoryHierarchyEntryHref } from '../../admin/src/utils/category-hierarchy-navigation';

test('hierarchy action matches only the category collection list, retaining the admin prefix', () => {
  const path = '/custom/admin/content-manager/collection-types/plugin%3A%3Acommerce.category';
  assert.equal(categoryHierarchyListPath(path + '/'), path);
  assert.equal(categoryHierarchyListPath('/admin/content-manager/collection-types/plugin::commerce.category'),
    '/admin/content-manager/collection-types/plugin::commerce.category');
  assert.equal(categoryHierarchyListPath(path + '/document-id'), undefined);
  assert.equal(categoryHierarchyListPath(path.replace('category', 'product')), undefined);
  assert.equal(categoryHierarchyListPath(path.replace('category', 'category-other')), undefined);
  assert.equal(categoryHierarchyListPath('/admin/%broken'), undefined);
  assert.equal(categoryHierarchyEntryHref(path, 'doc/id'), path + '/doc%2Fid');
});
