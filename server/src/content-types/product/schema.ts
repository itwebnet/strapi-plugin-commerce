export default {
  kind: 'collectionType',
  collectionName: 'commerce_products',
  info: { singularName: 'product', pluralName: 'products', displayName: 'Product' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' }, attributes: { collectionMembershipIds: { hidden: true }, brandDocumentId: { hidden: true } }, metadatas: { variants: { edit: { editable: false } }, collectionMembershipIds: { edit: { editable: false } }, brandDocumentId: { edit: { editable: false } } } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    category: { type: 'relation', relation: 'manyToOne', target: 'plugin::commerce.category', inversedBy: 'products', required: true },
    name: { type: 'string' },
    attributes: { type: 'json', customField: 'plugin::commerce.attributes-editor', default: {} },
    media: { type: 'media', multiple: true, allowedTypes: ['images'] },
    variants: { type: 'relation', relation: 'oneToMany', target: 'plugin::commerce.variant', mappedBy: 'product' },
    collections: { type: 'relation', relation: 'manyToMany', target: 'plugin::commerce.collection' },
    brand: { type: 'relation', relation: 'manyToOne', target: 'plugin::commerce.brand' },
    collectionMembershipIds: { type: 'json', private: true },
    brandDocumentId: { type: 'string', private: true },
  },
};
