import { UIDS } from './uids';
import { registerCatalogMutationBoundary } from './services/catalog-mutation';
import { disableCommerceGraphql } from './services/graphql';

export default ({ strapi }: { strapi: any }) => {
  registerCatalogMutationBoundary(strapi);
  disableCommerceGraphql(strapi);
  for (const uid of Object.values(UIDS)) {
    const schema = strapi.contentTypes[uid];
    if (schema) strapi.contentAPI?.permissions?.register?.(uid, schema);
  }
};
