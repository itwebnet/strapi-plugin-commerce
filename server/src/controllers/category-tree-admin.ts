import { placeCategoryAdmin, readCategoryTreeAdmin } from '../services/category-tree-admin';

export default ({ strapi }: { strapi: any }) => ({
  async find(ctx: any) {
    try { ctx.body = await readCategoryTreeAdmin(strapi); }
    catch { ctx.status = 403; ctx.body = { error: { message: 'Category tree is unavailable.' } }; }
  },
  async place(ctx: any) {
    const body = ctx.request?.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some((key) => !['documentId', 'parentDocumentId', 'beforeSiblingDocumentId'].includes(key)) ||
      typeof body.documentId !== 'string' || !body.documentId ||
      !(body.parentDocumentId === null || (typeof body.parentDocumentId === 'string' && body.parentDocumentId)) ||
      (body.beforeSiblingDocumentId !== undefined && (typeof body.beforeSiblingDocumentId !== 'string' || !body.beforeSiblingDocumentId))) {
      ctx.status = 400; ctx.body = { error: { message: 'Invalid category placement.' } }; return;
    }
    try { ctx.body = await placeCategoryAdmin(strapi, body); }
    catch (error) {
      const validation = error instanceof Error && error.name === 'ValidationError';
      ctx.status = validation ? 400 : 403;
      ctx.body = { error: { message: validation ? 'Invalid category placement.' : 'Category placement is unavailable.' } };
    }
  },
});
