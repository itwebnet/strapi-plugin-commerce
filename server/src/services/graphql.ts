import { UIDS } from '../uids';

export function disableCommerceGraphql(strapi: any): void {
  if (!strapi.plugins?.graphql) return;
  const extension = strapi.plugin('graphql').service('extension');
  for (const uid of Object.values(UIDS)) extension.shadowCRUD(uid).disable();
}
