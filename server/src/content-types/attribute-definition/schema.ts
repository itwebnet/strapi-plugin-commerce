export default {
  kind: 'collectionType',
  collectionName: 'commerce_attribute_definitions',
  info: { singularName: 'attribute-definition', pluralName: 'attribute-definitions', displayName: 'Attribute Definition' },
  options: { draftAndPublish: false },
  config: { settings: { relationOpenMode: 'page' } },
  pluginOptions: { 'content-manager': { visible: true }, 'content-type-builder': { visible: false } },
  attributes: {
    category: { type: 'relation', relation: 'manyToOne', target: 'plugin::commerce.category', required: true },
    key: { type: 'string', required: true },
    level: { type: 'enumeration', enum: ['category', 'product', 'variant'], required: true },
    valueType: { type: 'enumeration', enum: ['string', 'integer', 'number', 'boolean'], required: true },
    required: { type: 'boolean', default: false, required: true },
    displayName: { type: 'string', required: false },
    allowedValues: { type: 'json', customField: 'plugin::commerce.allowed-values', required: false },
  },
};
