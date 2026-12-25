import register from './register';
import contentTypes from './content-types';
import routes from './routes/catalog';
import categoryTreeAdminRoutes from './routes/category-tree-admin';
import catalog from './controllers/catalog';
import categoryTreeAdmin from './controllers/category-tree-admin';
import { backfillCatalogSlugs, backfillProductSlugs } from './services/catalog-slug-backfill';

export default {
  register,
  bootstrap: async ({ strapi }: { strapi: any }) => {
    await backfillCatalogSlugs(strapi);
    await backfillProductSlugs(strapi);
  },
  controllers: { catalog, 'category-tree-admin': categoryTreeAdmin },
  routes: { ...categoryTreeAdminRoutes, ...routes },
  contentTypes,
};
