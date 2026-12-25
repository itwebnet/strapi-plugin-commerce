import type { AttributeDefinition } from '../../../server/src/services/attribute-validation';
import type { PublicCategorySource, PublicProductSource, PublicVariantSource } from '../../../server/src/services/public-catalog';

export const definitions: AttributeDefinition[] = [
  { documentId: 'd-dept', categoryId: 'cat-apparel', key: 'department', level: 'category', valueType: 'string', required: true },
  { documentId: 'd-material', categoryId: 'cat-apparel', key: 'material', level: 'product', valueType: 'string', required: true },
  { documentId: 'd-size', categoryId: 'cat-apparel', key: 'size', level: 'variant', valueType: 'string', required: true },
  { documentId: 'd-sector', categoryId: 'cat-electronics', key: 'sector', level: 'category', valueType: 'string', required: true },
  { documentId: 'd-watts', categoryId: 'cat-electronics', key: 'powerWatts', level: 'product', valueType: 'number', required: true },
  { documentId: 'd-wireless', categoryId: 'cat-electronics', key: 'wireless', level: 'variant', valueType: 'boolean', required: true },
];

export const apparelCategory: PublicCategorySource = { documentId: 'cat-apparel', name: 'Synthetic Apparel', slug: 'synthetic-apparel', attributes: { department: 'synthetic_apparel' } };
const apparelProductBase: PublicProductSource = { documentId: 'prod-shirt', name: 'Synthetic Shirt', slug: 'synthetic-shirt', attributes: { material: 'synthetic_cotton' }, category: apparelCategory };
export const apparelVariant: PublicVariantSource = { documentId: 'var-m', sku: 'SYN-APPAREL-M', attributes: { size: 'M' }, priceAmount: '49.90', currency: 'USD', stock: 8, product: apparelProductBase };
export const apparelProduct: PublicProductSource = { ...apparelProductBase, variants: [apparelVariant] };

export const electronics: { category: PublicCategorySource; product: PublicProductSource; variant: PublicVariantSource } = {
  category: { documentId: 'cat-electronics', name: 'Synthetic Electronics', slug: 'synthetic-electronics', attributes: { sector: 'consumer_electronics' } },
  product: { documentId: 'prod-device', name: 'Synthetic Device', slug: 'synthetic-device', attributes: { powerWatts: 65 }, category: { documentId: 'cat-electronics', name: 'Synthetic Electronics', slug: 'synthetic-electronics', attributes: { sector: 'consumer_electronics' } } },
  variant: { documentId: 'var-device', sku: 'SYN-ELECTRONICS-01', attributes: { wireless: false }, priceAmount: '129.001', currency: 'USD', stock: 3 },
};
