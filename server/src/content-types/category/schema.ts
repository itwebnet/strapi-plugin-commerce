export default {
  kind: 'collectionType',
  collectionName: 'commerce_categories',
  info: { singularName: 'category', pluralName: 'categories', displayName: 'Category' },
  options: { draftAndPublish: true },
  config: { settings: { relationOpenMode: 'page' }, metadatas: { products: { edit: { editable: false } } } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    name: { type: 'string' },
    attributes: { type: 'json', customField: 'plugin::commerce.attributes-editor', default: {} },
    products: { type: 'relation', relation: 'oneToMany', target: 'plugin::commerce.product', mappedBy: 'category' },
  },
};
