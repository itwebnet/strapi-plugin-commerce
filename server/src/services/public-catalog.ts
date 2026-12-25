import { UIDS } from '../uids';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { withReadLock } from './catalog-transaction';
import { validateMembershipSnapshot } from './collection-service';
import { classifyMediaMime, type CatalogMediaKind } from './catalog-integrity';
import { orderCategorySiblings, type CategoryHierarchySnapshot } from './category-service';
import { findCatalogSlugOwner } from './catalog-slug-reservation';

export type PublicMediaSource = { id?: number; mime?: string; url?: string; provider?: string; isUrlSigned?: boolean;
  alternativeText?: string | null; caption?: string | null; width?: number | null; height?: number | null };
export type PublicMediaItem = { type: CatalogMediaKind; url: string; mime: string; alternativeText: string | null;
  caption: string | null; width: number | null; height: number | null };
export type PublicMediaPolicy = { configuredProvider?: unknown; providerIsPrivate: boolean };
export type PublicVariantSource = { documentId: string; sku: string; attributes?: unknown; priceAmount: string; currency: string; stock: number; media?: PublicMediaSource[]; product?: PublicProductSource };
export type PublicBrandSource = { documentId: string; name: string; slug: string; logo?: PublicMediaSource | null; description?: string | null };
export type PublicProductSource = { documentId: string; name: string; slug: string; attributes?: unknown; media?: PublicMediaSource[]; category?: PublicCategorySource; variants?: PublicVariantSource[]; brand?: PublicBrandSource; brandDocumentId?: unknown };
export type PublicCategorySource = CategoryHierarchySnapshot & { name: string; slug: string; attributes?: unknown; media?: PublicMediaSource[]; id?: number };

/** Local Upload URLs are public only when both the configured and stored provider are local and the native provider is not private. */
export function projectPublicMedia(files: unknown, policy?: PublicMediaPolicy,
  allowedKinds: readonly CatalogMediaKind[] = ['image', 'video']): PublicMediaItem[] {
  if (!Array.isArray(files) || policy?.configuredProvider !== 'local' || policy.providerIsPrivate !== false) return [];
  const result: PublicMediaItem[] = [];
  for (const file of files as PublicMediaSource[]) {
    if (!file || file.provider !== 'local' || file.isUrlSigned === true || typeof file.url !== 'string' ||
      !/^\/uploads\/[^/?#]+$/.test(file.url) || typeof file.mime !== 'string') continue;
    const type = classifyMediaMime(file.mime);
    if (!type || !allowedKinds.includes(type)) continue;
    result.push({ type, url: file.url, mime: file.mime, alternativeText: file.alternativeText ?? null,
      caption: file.caption ?? null, width: Number.isSafeInteger(file.width) ? file.width! : null,
      height: Number.isSafeInteger(file.height) ? file.height! : null });
  }
  return result;
}

export function eligibleCategory(category: PublicCategorySource | undefined, definitions: AttributeDefinition[]): category is PublicCategorySource {
  return Boolean(category && typeof category.name === 'string' && category.name.trim() &&
    validateAttributeMap(category.attributes, definitions, category.documentId, 'category', true).length === 0);
}

export function eligibleCategoryChain(category: PublicCategorySource, byDocumentId: Map<string, PublicCategorySource>,
  definitions: AttributeDefinition[]): boolean {
  const visited = new Set<string>();
  let current: PublicCategorySource | undefined = category;
  while (current) {
    if (visited.has(current.documentId) || !current.publishedAt || !eligibleCategory(current, definitions)) return false;
    visited.add(current.documentId);
    const parentId = current.parentDocumentId ?? null;
    if (parentId === null) return true;
    current = byDocumentId.get(parentId);
  }
  return false;
}

export function projectCategoryTree(categories: PublicCategorySource[], mediaPolicy?: PublicMediaPolicy): any[] {
  const byParent = new Map<string | null, PublicCategorySource[]>();
  for (const category of categories) {
    const parent = category.parentDocumentId ?? null;
    byParent.set(parent, [...(byParent.get(parent) ?? []), category]);
  }
  const build = (parent: string | null, ancestors: Set<string>): any[] => orderCategorySiblings(byParent.get(parent) ?? [], parent)
    .filter((category) => !ancestors.has(category.documentId))
    .map((category) => ({ category: projectCategory(category, mediaPolicy),
      children: build(category.documentId, new Set([...ancestors, category.documentId])) }));
  return build(null, new Set());
}

export function eligibleVariant(variant: PublicVariantSource, definitions: AttributeDefinition[]): boolean {
  return validateCommercial(variant, true).length === 0 &&
    validateAttributeMap(variant.attributes, definitions, variant.product?.category?.documentId ?? '', 'variant', true).length === 0 &&
    Boolean(variant.product && eligibleCategory(variant.product.category, definitions) &&
      validateAttributeMap(variant.product.attributes, definitions, variant.product.category.documentId, 'product', true).length === 0);
}

export function projectVariant(variant: PublicVariantSource, mediaPolicy?: PublicMediaPolicy): Record<string, unknown> {
  return { documentId: variant.documentId, sku: variant.sku, attributes: variant.attributes ?? {},
    price: { amount: variant.priceAmount, currency: variant.currency }, stock: variant.stock,
    availability: variant.stock > 0 ? 'available' : 'unavailable', media: projectPublicMedia(variant.media, mediaPolicy) };
}

export function projectCategory(category: PublicCategorySource, mediaPolicy?: PublicMediaPolicy): Record<string, unknown> {
  return { documentId: category.documentId, name: category.name, slug: category.slug, attributes: category.attributes ?? {},
    media: projectPublicMedia(category.media, mediaPolicy, ['image']) };
}

export function projectProduct(product: PublicProductSource, definitions: AttributeDefinition[], mediaPolicy?: PublicMediaPolicy): Record<string, unknown> | undefined {
  if (!eligibleCategory(product.category, definitions) || typeof product.name !== 'string' || !product.name.trim()) return undefined;
  if (validateAttributeMap(product.attributes, definitions, product.category.documentId, 'product', true).length) return undefined;
  const variants = (product.variants ?? []).filter((variant) => variant.product?.documentId === product.documentId &&
    eligibleVariant(variant, definitions))
    .sort((a, b) => a.documentId.localeCompare(b.documentId)).map((variant) => projectVariant(variant, mediaPolicy));
  if (!variants.length) return undefined;
  return { documentId: product.documentId, name: product.name, slug: product.slug, attributes: product.attributes ?? {},
    category: projectCategory(product.category, mediaPolicy), variants, media: projectPublicMedia(product.media, mediaPolicy, ['image']),
    ...(product.brand ? { brand: { documentId: product.brand.documentId, name: product.brand.name, slug: product.brand.slug,
      logo: projectPublicMedia(product.brand.logo ? [product.brand.logo] : [], mediaPolicy, ['image'])[0] ?? null,
      ...(product.brand.description !== undefined ? { description: product.brand.description } : {}) } } : {}) };
}

function publicBrand(row: any, sanitized: any): PublicBrandSource | undefined {
  if (!row?.publishedAt || typeof row.documentId !== 'string' || sanitized?.documentId !== row.documentId ||
    typeof sanitized.name !== 'string' || !sanitized.name.trim() || typeof sanitized.slug !== 'string' || !sanitized.slug.trim()) return undefined;
  return { documentId: row.documentId, name: sanitized.name, slug: sanitized.slug,
    logo: sanitized.logo && typeof sanitized.logo === 'object' ? sanitized.logo : null,
    ...(typeof sanitized.description === 'string' ? { description: sanitized.description } : {}) };
}

function projectBrandDto(brand: PublicBrandSource, mediaPolicy?: PublicMediaPolicy): Record<string, unknown> {
  return { documentId: brand.documentId, name: brand.name, slug: brand.slug,
    logo: projectPublicMedia(brand.logo ? [brand.logo] : [], mediaPolicy, ['image'])[0] ?? null,
    ...(brand.description !== undefined ? { description: brand.description } : {}) };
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

export async function readPublicCatalog(strapi: any, kind: 'categories' | 'categoriesTree' | 'category' | 'categoryProducts' | 'products' | 'product' | 'productBySlug' | 'collections' | 'collection' | 'brands' | 'brand' | 'brandProducts' | 'categoryBySlug' | 'collectionBySlug' | 'brandBySlug', args: { documentId?: string; slug?: string; limit?: number; offset?: number }): Promise<any> {
  return withReadLock(strapi, async () => {
    const slugLookup = kind === 'categoryBySlug' ? 'category' : kind === 'collectionBySlug' ? 'collection'
      : kind === 'brandBySlug' ? 'brand' : kind === 'productBySlug' ? 'product' : undefined;
    if (slugLookup) {
      const owner = await findCatalogSlugOwner(strapi, slugLookup, args.slug ?? '');
      if (!owner) return undefined;
      kind = slugLookup;
      args = { ...args, documentId: owner };
    }
    if (kind === 'collections') {
      const raw = await findAll(strapi, UIDS.collection, { status: 'published' });
      const collections: Array<{ documentId: string; name: string; slug: string }> = [];
      for (const row of raw) {
        if (!row.publishedAt || !row.documentId) continue;
        const sanitized = await strapi.contentAPI.sanitize.output(row, strapi.contentTypes[UIDS.collection], { auth: null });
        if (sanitized.documentId === row.documentId && typeof sanitized.name === 'string' && sanitized.name.trim() && typeof sanitized.slug === 'string' && sanitized.slug.trim()) {
          collections.push({ documentId: sanitized.documentId, name: sanitized.name, slug: sanitized.slug });
        }
      }
      return paginate(collections.sort((a, b) => a.documentId.localeCompare(b.documentId)), args.limit ?? 25, args.offset ?? 0);
    }
    const mediaPolicy = await resolveMediaPolicy(strapi);
    const publishedBrands = new Map<string, PublicBrandSource>();
    const publishedBrandIds = new Set<string>();
    const needsBrandRows = ['brands', 'brand', 'brandProducts', 'products', 'product', 'categoryProducts', 'collection'].includes(kind);
    if (needsBrandRows) {
      const rawPublishedBrands = await findAll(strapi, UIDS.brand, { status: 'published', populate: { logo: true } });
      for (const raw of rawPublishedBrands) {
        if (!raw.publishedAt || typeof raw.documentId !== 'string') continue;
        publishedBrandIds.add(raw.documentId);
        const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.brand], { auth: null });
        const dto = publicBrand(raw, sanitized);
        if (dto) publishedBrands.set(dto.documentId, dto);
      }
    }
    if (kind === 'brands') return paginate([...publishedBrands.values()].sort((a, b) => a.documentId.localeCompare(b.documentId)
      ).map((brand) => projectBrandDto(brand, mediaPolicy)), args.limit ?? 25, args.offset ?? 0);
    if (kind === 'brand') {
      const brand = publishedBrands.get(args.documentId ?? '');
      return brand ? projectBrandDto(brand, mediaPolicy) : undefined;
    }
    const rawDraftBrands = ['brandProducts', 'products', 'product', 'categoryProducts', 'collection'].includes(kind)
      ? await findAll(strapi, UIDS.brand, { status: 'draft' }) : [];
    const draftModes = new Map<string, unknown>(rawDraftBrands.filter((row: any) => typeof row.documentId === 'string')
      .map((row: any) => [row.documentId, row.unpublishBehavior]));
    if (kind === 'brandProducts' && !publishedBrands.has(args.documentId ?? '')) return undefined;
    const definitions = definitionsFor(await findAll(strapi, UIDS.definition, { populate: { category: true } }));
    const rawCategories = await findAll(strapi, UIDS.category, { status: 'published', populate: { media: true } });
    // Match physical published relations as well as logical identity. Do not
    // reconstruct missing links or accept a draft row of the same document.
    const categories = new Map<number, PublicCategorySource>();
    for (const raw of rawCategories) {
      if (!raw.publishedAt || raw.id == null) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.category], { auth: null });
      if (sanitized.documentId === raw.documentId && typeof sanitized.documentId === 'string' && typeof sanitized.slug === 'string' && sanitized.slug.trim()) {
        categories.set(raw.id, { ...sanitized, id: raw.id, parentDocumentId: raw.parentDocumentId ?? null,
          sortOrder: raw.sortOrder ?? 0, publishedAt: raw.publishedAt });
      }
    }
    const publishedByDocumentId = new Map([...categories.values()].map((item) => [item.documentId, item]));
    for (const [id, category] of categories) {
      if (!eligibleCategoryChain(category, publishedByDocumentId, definitions)) categories.delete(id);
    }
    const byDocumentId = new Map([...categories.values()].map((item) => [item.documentId, item]));
    if (kind === 'categoriesTree') return { data: projectCategoryTree([...categories.values()], mediaPolicy) };
    if (kind === 'category' || kind === 'categoryProducts') {
      const selected = byDocumentId.get(args.documentId ?? '');
      if (!selected) return undefined;
      if (kind === 'category') {
        const children = orderCategorySiblings([...categories.values()], selected.documentId)
          .map((child) => projectCategory(child, mediaPolicy));
        return { category: projectCategory(selected, mediaPolicy), children };
      }
    }
    if (kind === 'categories') {
      const data = [...categories.values()].sort((a, b) => a.documentId.localeCompare(b.documentId)).map((category) => projectCategory(category, mediaPolicy));
      return paginate(data, args.limit ?? 25, args.offset ?? 0);
    }
    const rawCollections = kind === 'collection' ? await findAll(strapi, UIDS.collection, { status: 'published' }) : [];
    const collections = new Map<string, { documentId: string; name: string; slug: string }>();
    for (const raw of rawCollections) {
      if (!raw.publishedAt || !raw.documentId) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.collection], { auth: null });
      if (sanitized.documentId === raw.documentId && typeof sanitized.name === 'string' && sanitized.name.trim() && typeof sanitized.slug === 'string' && sanitized.slug.trim()) {
        collections.set(sanitized.documentId, { documentId: sanitized.documentId, name: sanitized.name, slug: sanitized.slug });
      }
    }
    if (kind === 'collection' && !collections.has(args.documentId ?? '')) return undefined;
    const rawProducts = await findAll(strapi, UIDS.product, { status: 'published', populate: { category: true, media: true, brand: true } });
    const products = new Map<number, PublicProductSource>();
    const membershipByProduct = new Map<string, string[]>();
    for (const raw of rawProducts) {
      if (!raw.publishedAt || raw.id == null) continue;
      const category = categories.get(raw.category?.id);
      if (!category || category.documentId !== raw.category?.documentId) continue;
      let publicBrand: PublicBrandSource | undefined;
      const logicalBrandId = raw.brandDocumentId == null ? null : raw.brandDocumentId;
      const nativeBrandId = typeof raw.brand?.documentId === 'string' ? raw.brand.documentId : undefined;
      if (logicalBrandId !== null) {
        if (typeof logicalBrandId !== 'string' || !logicalBrandId || (nativeBrandId && nativeBrandId !== logicalBrandId)) throw new Error('Invalid Product Brand identity.');
        publicBrand = publishedBrands.get(logicalBrandId);
        if (!publicBrand) {
          if (publishedBrandIds.has(logicalBrandId)) throw new Error('Published Brand projection is unavailable.');
          const mode = draftModes.get(logicalBrandId);
          if (mode === 'hide-products') continue;
          if (mode === 'detach-products') throw new Error('Unpublished Detach Brand retains a Product reference.');
          if (mode !== 'keep-products-visible') throw new Error('Product references an unavailable Brand.');
        }
      } else if (nativeBrandId) throw new Error('Product Brand snapshot is missing.');
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.product], { auth: null });
      if (sanitized.documentId !== raw.documentId) continue;
      products.set(raw.id, { ...sanitized, category, variants: [], brand: publicBrand, brandDocumentId: logicalBrandId });
      if (kind === 'collection') {
        membershipByProduct.set(raw.documentId, validateMembershipSnapshot(raw.collectionMembershipIds));
      }
    }
    const rawVariants = await findAll(strapi, UIDS.variant, { status: 'published', populate: { product: true, media: true } });
    for (const raw of rawVariants) {
      if (!raw.publishedAt || raw.id == null) continue;
      const product = products.get(raw.product?.id);
      if (!product || product.documentId !== raw.product?.documentId) continue;
      const sanitized = await strapi.contentAPI.sanitize.output(raw, strapi.contentTypes[UIDS.variant], { auth: null });
      if (sanitized.documentId !== raw.documentId) continue;
      product.variants!.push({ ...sanitized, product });
    }
    const projected = [...products.values()].map((product) => projectProduct(product, definitions, mediaPolicy)).filter(Boolean)
      .sort((a: any, b: any) => a.documentId.localeCompare(b.documentId));
    if (kind === 'product') return projected.find((product: any) => product.documentId === args.documentId);
    if (kind === 'brandProducts') return paginate(projected.filter((product: any) => product.brand?.documentId === args.documentId), args.limit ?? 25, args.offset ?? 0);
    if (kind === 'categoryProducts') {
      const direct = projected.filter((product: any) => product.category.documentId === args.documentId);
      return paginate(direct, args.limit ?? 25, args.offset ?? 0);
    }
    if (kind === 'collection') {
      const collection = collections.get(args.documentId ?? '')!;
      const members = projected.filter((product: any) => membershipByProduct.get(product.documentId)?.includes(collection.documentId));
      return { data: { ...collection, products: paginate(members, args.limit ?? 25, args.offset ?? 0).data },
        meta: paginate(members, args.limit ?? 25, args.offset ?? 0).meta };
    }
    return paginate(projected, args.limit ?? 25, args.offset ?? 0);
  });
}

async function resolveMediaPolicy(strapi: any): Promise<PublicMediaPolicy> {
  try {
    const configuredProvider = strapi.config?.get?.('plugin::upload')?.provider;
    const provider = strapi.plugin?.('upload')?.provider;
    if (typeof provider?.isPrivate !== 'function') return { configuredProvider, providerIsPrivate: true };
    const isPrivate = await provider.isPrivate();
    return { configuredProvider, providerIsPrivate: isPrivate !== false };
  } catch {
    return { providerIsPrivate: true };
  }
}
