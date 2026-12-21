export const UIDS = {
  category: 'plugin::commerce.category',
  product: 'plugin::commerce.product',
  variant: 'plugin::commerce.variant',
  definition: 'plugin::commerce.attribute-definition',
  collection: 'plugin::commerce.collection',
} as const;

export type CatalogUid = (typeof UIDS)[keyof typeof UIDS];
