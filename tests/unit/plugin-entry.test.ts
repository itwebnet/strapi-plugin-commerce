import test from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../../server/src/index';

test('SDK server entry exposes wrapped native schemas and the named catalog controller factory', () => {
  assert.deepEqual(Object.keys(plugin.contentTypes).sort(), ['attribute-definition', 'brand', 'category', 'collection', 'product', 'variant']);
  for (const [name, definition] of Object.entries(plugin.contentTypes)) {
    assert.equal(definition.schema.info.singularName, name);
  }
  const controller = plugin.controllers.catalog({ strapi: {} });
  assert.equal(typeof controller.listCategories, 'function');
  assert.equal(typeof controller.listCollections, 'function');
  assert.equal(typeof controller.getCollection, 'function');
  assert.equal(typeof controller.listProducts, 'function');
  assert.equal(typeof controller.getProduct, 'function');
  assert.equal(typeof controller.listBrands, 'function');
  assert.equal(typeof controller.getBrand, 'function');
  assert.equal(typeof controller.listBrandProducts, 'function');
});

// Strapi 5.67.0 validates all four required settings when a custom settings object is provided.
test('Commerce relation navigation supplies the complete required native settings', () => {
  for (const { schema } of Object.values(plugin.contentTypes)) {
    assert.deepEqual(schema.config.settings, { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' });
  }
});
