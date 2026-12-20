import { registerCatalogMutationBoundary } from './services/catalog-mutation';
import { disableCommerceGraphql } from './services/graphql';

export default ({ strapi }: { strapi: any }) => {
  registerCatalogMutationBoundary(strapi);
  disableCommerceGraphql(strapi);
};
