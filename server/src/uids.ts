export const UIDS = {
  category: 'plugin::commerce.category',
  product: 'plugin::commerce.product',
  variant: 'plugin::commerce.variant',
  definition: 'plugin::commerce.attribute-definition',
  collection: 'plugin::commerce.collection',
  brand: 'plugin::commerce.brand',
} as const;

export type CatalogUid = (typeof UIDS)[keyof typeof UIDS];
