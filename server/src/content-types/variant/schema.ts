export default {
  kind: 'collectionType',
  collectionName: 'commerce_variants',
  info: { singularName: 'variant', pluralName: 'variants', displayName: 'Variant' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    product: { type: 'relation', relation: 'manyToOne', target: 'plugin::commerce.product', inversedBy: 'variants', required: true },
    sku: { type: 'string' },
    attributes: { type: 'json', customField: 'plugin::commerce.attributes-editor', default: {} },
    media: { type: 'media', multiple: true, allowedTypes: ['images', 'videos'] },
    priceAmount: { type: 'text' },
    currency: { type: 'string' },
    stock: { type: 'integer' },
  },
};
