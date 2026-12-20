import test from 'node:test';
import assert from 'node:assert/strict';
import plugin from '../../server/src/index';

test('SDK server entry exposes wrapped native schemas and the named catalog controller factory', () => {
  assert.deepEqual(Object.keys(plugin.contentTypes).sort(), ['attribute-definition', 'category', 'product', 'variant']);
  for (const [name, definition] of Object.entries(plugin.contentTypes)) {
    assert.equal(definition.schema.info.singularName, name);
  }
  const controller = plugin.controllers.catalog({ strapi: {} });
  assert.equal(typeof controller.listCategories, 'function');
  assert.equal(typeof controller.listProducts, 'function');
  assert.equal(typeof controller.getProduct, 'function');
});
