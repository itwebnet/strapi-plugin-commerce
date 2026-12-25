import { readPublicCatalog } from '../services/public-catalog';
import { isValidCatalogSlug } from '../services/catalog-slug-reservation';

class InvalidQuery extends Error {}

function parsePage(query: Record<string, unknown>): { limit: number; offset: number } {
  const keys = Object.keys(query);
  if (keys.some((key) => key !== 'limit' && key !== 'offset')) throw new InvalidQuery('Unsupported query parameter.');
  const integer = (value: unknown, fallback: number, min: number, max: number): number => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) throw new InvalidQuery('Malformed pagination parameter.');
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < min || number > max) throw new InvalidQuery('Pagination parameter is out of range.');
    return number;
  };
  return { limit: integer(query.limit, 25, 1, 100), offset: integer(query.offset, 0, 0, Number.MAX_SAFE_INTEGER) };
}

function publicError(ctx: any, status: number, message: string): void {
  ctx.status = status;
  ctx.body = { data: null, error: { status, name: status === 404 ? 'NotFoundError' : status === 503 ? 'ServiceUnavailableError' : 'BadRequestError', message, details: {} } };
}

export default ({ strapi }: { strapi: any }) => ({
  async listCategories(ctx: any) {
    try { const page = await readPublicCatalog(strapi, 'categories', parsePage(ctx.query));
      ctx.body = page; }
    catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getCategoryTree(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    try { ctx.body = await readPublicCatalog(strapi, 'categoriesTree', {}); }
    catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getCategory(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    try {
      const data = await readPublicCatalog(strapi, 'category', { documentId: ctx.params.documentId });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getCategoryBySlug(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    if (!isValidCatalogSlug(ctx.params.slug)) return publicError(ctx, 400, 'Invalid catalog slug.');
    try {
      const data = await readPublicCatalog(strapi, 'categoryBySlug', { slug: ctx.params.slug });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async listCategoryProducts(ctx: any) {
    try {
      const page = await readPublicCatalog(strapi, 'categoryProducts', { ...parsePage(ctx.query), documentId: ctx.params.documentId });
      if (!page) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = page;
    } catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async listCollections(ctx: any) {
    try { ctx.body = await readPublicCatalog(strapi, 'collections', parsePage(ctx.query)); }
    catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getCollection(ctx: any) {
    try {
      const page = await readPublicCatalog(strapi, 'collection', { ...parsePage(ctx.query), documentId: ctx.params.documentId });
      if (!page) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = page;
    } catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getCollectionBySlug(ctx: any) {
    if (!isValidCatalogSlug(ctx.params.slug)) return publicError(ctx, 400, 'Invalid catalog slug.');
    try {
      const page = await readPublicCatalog(strapi, 'collectionBySlug', { ...parsePage(ctx.query), slug: ctx.params.slug });
      if (!page) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = page;
    } catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async listBrands(ctx: any) {
    try { ctx.body = await readPublicCatalog(strapi, 'brands', parsePage(ctx.query)); }
    catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getBrand(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    try {
      const data = await readPublicCatalog(strapi, 'brand', { documentId: ctx.params.documentId });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getBrandBySlug(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    if (!isValidCatalogSlug(ctx.params.slug)) return publicError(ctx, 400, 'Invalid catalog slug.');
    try {
      const data = await readPublicCatalog(strapi, 'brandBySlug', { slug: ctx.params.slug });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async listBrandProducts(ctx: any) {
    try {
      const page = await readPublicCatalog(strapi, 'brandProducts', { ...parsePage(ctx.query), documentId: ctx.params.documentId });
      if (!page) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = page;
    } catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async listProducts(ctx: any) {
    try { const page = await readPublicCatalog(strapi, 'products', parsePage(ctx.query));
      ctx.body = page; }
    catch (error) { if (error instanceof InvalidQuery) publicError(ctx, 400, error.message); else publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getProduct(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    try {
      const data = await readPublicCatalog(strapi, 'product', { documentId: ctx.params.documentId });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
  async getProductBySlug(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    if (!isValidCatalogSlug(ctx.params.slug)) return publicError(ctx, 400, 'Invalid catalog slug.');
    try {
      const data = await readPublicCatalog(strapi, 'productBySlug', { slug: ctx.params.slug });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
});
