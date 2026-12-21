export default {
  kind: 'collectionType',
  collectionName: 'commerce_products',
  info: { singularName: 'product', pluralName: 'products', displayName: 'Product' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' }, metadatas: { variants: { edit: { editable: false } } } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    category: { type: 'relation', relation: 'manyToOne', target: 'plugin::commerce.category', inversedBy: 'products', required: true },
    name: { type: 'string' },
    attributes: { type: 'json', customField: 'plugin::commerce.attributes-editor', default: {} },
    variants: { type: 'relation', relation: 'oneToMany', target: 'plugin::commerce.variant', mappedBy: 'product' },
  },
};
