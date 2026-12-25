export default {
  kind: 'collectionType',
  collectionName: 'commerce_categories',
  info: { singularName: 'category', pluralName: 'categories', displayName: 'Category' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' }, metadatas: { products: { edit: { editable: false } } } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    name: { type: 'string' },
    slug: { type: 'uid', targetField: 'name', maxLength: 255 },
    parentDocumentId: { type: 'string', customField: 'plugin::commerce.category-parent-selector', default: null },
    sortOrder: { type: 'integer', default: 0 },
    attributes: { type: 'json', customField: 'plugin::commerce.attributes-editor', default: {} },
    media: { type: 'media', multiple: true, allowedTypes: ['images'] },
    products: { type: 'relation', relation: 'oneToMany', target: 'plugin::commerce.product', mappedBy: 'category' },
  },
};
