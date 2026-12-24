export default {
  kind: 'collectionType',
  collectionName: 'commerce_brands',
  info: { singularName: 'brand', pluralName: 'brands', displayName: 'Brand' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    name: { type: 'string' },
    slug: { type: 'uid', targetField: 'name', maxLength: 255 },
    logo: { type: 'media', multiple: false, allowedTypes: ['images'] },
    description: { type: 'text' },
    unpublishBehavior: {
      type: 'enumeration',
      enum: ['keep-products-visible', 'hide-products', 'detach-products'],
      default: 'keep-products-visible',
      required: true,
    },
  },
};
