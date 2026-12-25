export default {
  kind: 'collectionType',
  collectionName: 'commerce_collections',
  info: { singularName: 'collection', pluralName: 'collections', displayName: 'Collection' },
  options: { draftAndPublish: true },
  config: { settings: { bulkable: true, filterable: true, searchable: true, pageSize: 10, relationOpenMode: 'page' } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    name: { type: 'string', required: true },
    slug: { type: 'uid', targetField: 'name', maxLength: 255 },
  },
};
