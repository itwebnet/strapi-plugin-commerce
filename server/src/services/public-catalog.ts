import { UIDS } from '../uids';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { withReadLock } from './catalog-transaction';

export type PublicVariantSource = { documentId: string; sku: string; attributes?: unknown; priceAmount: string; currency: string; stock: number; product?: PublicProductSource };
export type PublicProductSource = { documentId: string; name: string; attributes?: unknown; category?: PublicCategorySource; variants?: PublicVariantSource[] };
export type PublicCategorySource = { documentId: string; name: string; attributes?: unknown };

export function eligibleCategory(category: PublicCategorySource | undefined, definitions: AttributeDefinition[]): category is PublicCategorySource {
  return Boolean(category && typeof category.name === 'string' && category.name.trim() &&
    validateAttributeMap(category.attributes ?? {}, definitions, category.documentId, 'category', true).length === 0);
}

export function eligibleVariant(variant: PublicVariantSource, definitions: AttributeDefinition[]): boolean {
  return validateCommercial(variant, true).length === 0 &&
    validateAttributeMap(variant.attributes ?? {}, definitions, variant.product?.category?.documentId ?? '', 'variant', true).length === 0 &&
    Boolean(variant.product && eligibleCategory(variant.product.category, definitions) &&
      validateAttributeMap(variant.product.attributes ?? {}, definitions, variant.product.category.documentId, 'product', true).length === 0);
}

export function projectVariant(variant: PublicVariantSource): Record<string, unknown> {
  return { documentId: variant.documentId, sku: variant.sku, attributes: variant.attributes ?? {},
    price: { amount: variant.priceAmount, currency: variant.currency }, stock: variant.stock,
    availability: variant.stock > 0 ? 'available' : 'unavailable' };
}

export function projectCategory(category: PublicCategorySource): Record<string, unknown> {
  return { documentId: category.documentId, name: category.name, attributes: category.attributes ?? {} };
}

export function projectProduct(product: PublicProductSource, definitions: AttributeDefinition[]): Record<string, unknown> | undefined {
  if (!eligibleCategory(product.category, definitions) || typeof product.name !== 'string' || !product.name.trim()) return undefined;
  if (validateAttributeMap(product.attributes ?? {}, definitions, product.category.documentId, 'product', true).length) return undefined;
  const variants = (product.variants ?? []).filter((variant) => eligibleVariant({ ...variant, product }, definitions))
    .sort((a, b) => a.documentId.localeCompare(b.documentId)).map(projectVariant);
  if (!variants.length) return undefined;
  return { documentId: product.documentId, name: product.name, attributes: product.attributes ?? {},
    category: projectCategory(product.category), variants };
}

export function paginate<T>(items: T[], limit: number, offset: number): { data: T[]; meta: { limit: number; offset: number; hasMore: boolean } } {
  return { data: items.slice(offset, offset + limit), meta: { limit, offset, hasMore: items.length > offset + limit } };
}

function definitionsFor(rows: any[]): AttributeDefinition[] {
  return rows.map((row) => ({ documentId: row.documentId, categoryId: row.category?.documentId,
    key: row.key, level: row.level, valueType: row.valueType, required: row.required }));
}

export async function readPublicCatalog(strapi: any, kind: 'categories' | 'products' | 'product', args: { documentId?: string; limit?: number; offset?: number }): Promise<any> {
  return withReadLock(strapi, async () => {
    const definitions = definitionsFor(await strapi.documents(UIDS.definition).findMany({ populate: { category: true }, limit: 10000 }));
    const rawCategories = await strapi.documents(UIDS.category).findMany({ status: 'published', populate: { products: { status: 'published', populate: { variants: { status: 'published' } } } }, limit: 10000 });
    const categories = await Promise.all(rawCategories.map((category: any) =>
      strapi.contentAPI.sanitize.output(category, strapi.contentTypes[UIDS.category], { auth: null })));
    if (kind === 'categories') {
      const data = categories.filter((category: PublicCategorySource) => eligibleCategory(category, definitions))
        .sort((a: any, b: any) => a.documentId.localeCompare(b.documentId)).map(projectCategory);
      return paginate(data, args.limit ?? 25, args.offset ?? 0);
    }
    const products: PublicProductSource[] = categories.flatMap((category: any) => (category.products ?? []).map((product: any) => ({ ...product, category })));
    const projected = products.map((product) => projectProduct(product, definitions)).filter(Boolean)
      .sort((a: any, b: any) => a.documentId.localeCompare(b.documentId));
    if (kind === 'product') return projected.find((product: any) => product.documentId === args.documentId);
    return paginate(projected, args.limit ?? 25, args.offset ?? 0);
  });
}
