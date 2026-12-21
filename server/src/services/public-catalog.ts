import { UIDS } from '../uids';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { withReadLock } from './catalog-transaction';
import { validateMembershipSnapshot } from './collection-service';

export type PublicVariantSource = { documentId: string; sku: string; attributes?: unknown; priceAmount: string; currency: string; stock: number; product?: PublicProductSource };
export type PublicProductSource = { documentId: string; name: string; attributes?: unknown; category?: PublicCategorySource; variants?: PublicVariantSource[] };
export type PublicCategorySource = { documentId: string; name: string; attributes?: unknown };

export function eligibleCategory(category: PublicCategorySource | undefined, definitions: AttributeDefinition[]): category is PublicCategorySource {
  return Boolean(category && typeof category.name === 'string' && category.name.trim() &&
    validateAttributeMap(category.attributes, definitions, category.documentId, 'category', true).length === 0);
}

export function eligibleVariant(variant: PublicVariantSource, definitions: AttributeDefinition[]): boolean {
  return validateCommercial(variant, true).length === 0 &&
    validateAttributeMap(variant.attributes, definitions, variant.product?.category?.documentId ?? '', 'variant', true).length === 0 &&
    Boolean(variant.product && eligibleCategory(variant.product.category, definitions) &&
      validateAttributeMap(variant.product.attributes, definitions, variant.product.category.documentId, 'product', true).length === 0);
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
  if (validateAttributeMap(product.attributes, definitions, product.category.documentId, 'product', true).length) return undefined;
  const variants = (product.variants ?? []).filter((variant) => variant.product?.documentId === product.documentId &&
    eligibleVariant(variant, definitions))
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
    key: row.key, level: row.level, valueType: row.valueType, required: row.required, allowedValues: row.allowedValues }));
}

async function findAll(strapi: any, uid: string, params: Record<string, unknown> = {}): Promise<any[]> {
  return strapi.documents(uid).findMany(params);
}

export async function readPublicCatalog(strapi: any, kind: 'categories' | 'products' | 'product' | 'collections' | 'collection', args: { documentId?: string; limit?: number; offset?: number }): Promise<any> {
  return withReadLock(strapi, async () => {
    if (kind === 'collections') {
      const raw = await findAll(strapi, UIDS.collection, { status: 'published' });
      const collections: Array<{ documentId: string; name: string }> = [];
      for (const row of raw) {
        if (!row.publishedAt || !row.documentId) continue;
        const sanitized = await strapi.contentAPI.sanitize.output(row, strapi.contentTypes[UIDS.collection], { auth: null });
        if (sanitized.documentId === row.documentId && typeof sanitized.name === 'string' && sanitized.name.trim()) {
          collections.push({ documentId: sanitized.documentId, name: sanitized.name });
        }
      }
      return paginate(collections.sort((a, b) => a.documentId.localeCompare(b.documentId)), args.limit ?? 25, args.offset ?? 0);
    }
    const definitions = definitionsFor(await findAll(strapi, UIDS.definition, { populate: { category: true } }));
    const rawCategories = await findAll(strapi, UIDS.category, { status: 'published' });
    // Match physical published relations as well as logical identity. Do not
    // reconstruct missing links or accept a draft row of the same document.
    const categories = new Map<number, PublicCategorySource>();
    for (const raw of rawCategories) {
      if (!raw.publishedAt || raw.id == null) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.category], { auth: null });
      if (sanitized.documentId === raw.documentId && eligibleCategory(sanitized, definitions)) {
        categories.set(raw.id, sanitized);
      }
    }
    if (kind === 'categories') {
      const data = [...categories.values()].sort((a, b) => a.documentId.localeCompare(b.documentId)).map(projectCategory);
      return paginate(data, args.limit ?? 25, args.offset ?? 0);
    }
    const rawCollections = kind === 'collection' ? await findAll(strapi, UIDS.collection, { status: 'published' }) : [];
    const collections = new Map<string, { documentId: string; name: string }>();
    for (const raw of rawCollections) {
      if (!raw.publishedAt || !raw.documentId) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.collection], { auth: null });
      if (sanitized.documentId === raw.documentId && typeof sanitized.name === 'string' && sanitized.name.trim()) {
        collections.set(sanitized.documentId, { documentId: sanitized.documentId, name: sanitized.name });
      }
    }
    if (kind === 'collection' && !collections.has(args.documentId ?? '')) return undefined;
    const rawProducts = await findAll(strapi, UIDS.product, { status: 'published', populate: { category: true } });
    const products = new Map<number, PublicProductSource>();
    const membershipByProduct = new Map<string, string[]>();
    for (const raw of rawProducts) {
      if (!raw.publishedAt || raw.id == null) continue;
      const category = categories.get(raw.category?.id);
      if (!category || category.documentId !== raw.category?.documentId) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.product], { auth: null });
      if (sanitized.documentId !== raw.documentId) continue;
      products.set(raw.id, { ...sanitized, category, variants: [] });
      if (kind === 'collection') {
        membershipByProduct.set(raw.documentId, validateMembershipSnapshot(raw.collectionMembershipIds));
      }
    }
    const rawVariants = await findAll(strapi, UIDS.variant, { status: 'published', populate: { product: true } });
    for (const raw of rawVariants) {
      if (!raw.publishedAt || raw.id == null) continue;
      const product = products.get(raw.product?.id);
      if (!product || product.documentId !== raw.product?.documentId) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.variant], { auth: null });
      if (sanitized.documentId !== raw.documentId) continue;
      product.variants!.push({ ...sanitized, product });
    }
    const projected = [...products.values()].map((product) => projectProduct(product, definitions)).filter(Boolean)
      .sort((a: any, b: any) => a.documentId.localeCompare(b.documentId));
    if (kind === 'product') return projected.find((product: any) => product.documentId === args.documentId);
    if (kind === 'collection') {
      const collection = collections.get(args.documentId ?? '')!;
      const members = projected.filter((product: any) => membershipByProduct.get(product.documentId)?.includes(collection.documentId));
      return { data: { ...collection, products: paginate(members, args.limit ?? 25, args.offset ?? 0).data },
        meta: paginate(members, args.limit ?? 25, args.offset ?? 0).meta };
    }
    return paginate(projected, args.limit ?? 25, args.offset ?? 0);
  });
}
