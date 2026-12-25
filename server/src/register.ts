import { registerCatalogMutationBoundary } from './services/catalog-mutation';
import { slugReservationModel } from './services/catalog-slug-reservation';
import { disableCommerceGraphql } from './services/graphql';

export default ({ strapi }: { strapi: any }) => {
  strapi.get('models').add(slugReservationModel);
  strapi.customFields.register({
    name: 'attributes-editor',
    plugin: 'commerce',
    type: 'json',
  });
  strapi.customFields.register({
    name: 'allowed-values',
    plugin: 'commerce',
    type: 'json',
  });
  strapi.customFields.register({
    name: 'category-parent-selector',
    plugin: 'commerce',
    type: 'string',
  });
  registerCatalogMutationBoundary(strapi);
  disableCommerceGraphql(strapi);
};
