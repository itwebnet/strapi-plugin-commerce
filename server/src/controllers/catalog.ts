import { readPublicCatalog } from '../services/public-catalog';

function parsePage(query: Record<string, unknown>): { limit: number; offset: number } {
  const keys = Object.keys(query);
  if (keys.some((key) => key !== 'limit' && key !== 'offset')) throw Object.assign(new Error('Unsupported query parameter.'), { status: 400 });
  const integer = (value: unknown, fallback: number, min: number, max: number): number => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) throw Object.assign(new Error('Malformed pagination parameter.'), { status: 400 });
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < min || number > max) throw Object.assign(new Error('Pagination parameter is out of range.'), { status: 400 });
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
    catch (error: any) { publicError(ctx, error.status ?? 503, error.status === 400 ? error.message : 'Catalog is unavailable.'); }
  },
  async listProducts(ctx: any) {
    try { const page = await readPublicCatalog(strapi, 'products', parsePage(ctx.query));
      ctx.body = page; }
    catch (error: any) { publicError(ctx, error.status ?? 503, error.status === 400 ? error.message : 'Catalog is unavailable.'); }
  },
  async getProduct(ctx: any) {
    if (Object.keys(ctx.query).length) return publicError(ctx, 400, 'Query parameters are not supported.');
    try {
      const data = await readPublicCatalog(strapi, 'product', { documentId: ctx.params.documentId });
      if (!data) return publicError(ctx, 404, 'Catalog item not found');
      ctx.body = { data };
    } catch { publicError(ctx, 503, 'Catalog is unavailable.'); }
  },
});
