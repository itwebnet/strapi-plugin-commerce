import { UIDS } from '../uids';

export function validateCollectionName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function canonicalMembershipIds(value: unknown): string[] {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || id.length === 0)) {
    throw new Error('Malformed collection membership snapshot.');
  }
  return [...new Set(value)].sort((a, b) => a.localeCompare(b));
}

export function validateMembershipSnapshot(value: unknown): string[] {
  const ids = canonicalMembershipIds(value);
  if (value != null && JSON.stringify(ids) !== JSON.stringify(value)) throw new Error('Membership snapshot is not canonical.');
  return ids;
}

export function removeMembershipId(value: unknown, documentId: string): string[] {
  return validateMembershipSnapshot(value).filter((id) => id !== documentId);
}

export function discardCallerMembershipSnapshot(data: Record<string, unknown>): void {
  delete data.collectionMembershipIds;
}

export async function collectionIdsFromRelation(collections: unknown): Promise<string[]> {
  if (!Array.isArray(collections)) throw new Error('Malformed native collection relation.');
  return canonicalMembershipIds(collections.map((collection: any) => collection?.documentId));
}

export async function stampDraftMembership(strapi: any, documentId: string): Promise<string[]> {
  const product = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft', populate: { collections: true } });
  if (!product?.id) throw new Error('Saved product draft is unavailable.');
  const ids = await collectionIdsFromRelation(product.collections);
  const metadata = strapi.db.metadata.get(UIDS.product);
  const field = metadata?.attributes?.collectionMembershipIds;
  if (!field?.columnName) throw new Error('Product membership metadata is unavailable.');
  await strapi.db.queryBuilder(UIDS.product).update({ collectionMembershipIds: JSON.stringify(ids) }).where({ id: product.id }).execute();
  const saved = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft' });
  if (JSON.stringify(canonicalMembershipIds(saved?.collectionMembershipIds)) !== JSON.stringify(ids)) throw new Error('Draft membership snapshot postcondition failed.');
  return ids;
}

export async function restoreDraftMembership(strapi: any, documentId: string, membership: unknown): Promise<string[]> {
  const ids = validateMembershipSnapshot(membership);
  // The pinned Strapi transaction shares one connection; do not issue parallel reads.
  const collections: any[] = [];
  for (const id of ids) {
    const collection = await strapi.documents(UIDS.collection).findOne({ documentId: id, status: 'draft' });
    if (!collection?.id || collection.documentId !== id) throw new Error('Published membership lost its retained collection anchor.');
    collections.push(collection);
  }
  const product = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft' });
  if (!product?.id) throw new Error('Discarded product draft is unavailable.');
  const tx = await strapi.db.transaction();
  await strapi.db.entityManager.updateRelations(UIDS.product, product.id, { collections: { set: collections.map((item: any) => ({ id: item.id })) } }, { transaction: tx.get() });
  await strapi.db.queryBuilder(UIDS.product).update({ collectionMembershipIds: JSON.stringify(ids) }).where({ id: product.id }).execute();
  const restored = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft', populate: { collections: true } });
  const restoredIds = await collectionIdsFromRelation(restored?.collections ?? []);
  if (JSON.stringify(restoredIds) !== JSON.stringify(ids) || JSON.stringify(canonicalMembershipIds(restored?.collectionMembershipIds)) !== JSON.stringify(ids)) {
    throw new Error('Discarded product membership restoration failed.');
  }
  return ids;
}

export async function removeDeletedCollectionMembership(strapi: any, rowsByStatus: any[][], documentId: string): Promise<void> {
  for (const row of rowsByStatus.flat()) {
    const ids = removeMembershipId(row.collectionMembershipIds, documentId);
    await strapi.db.queryBuilder(UIDS.product).update({ collectionMembershipIds: JSON.stringify(ids) }).where({ id: row.id }).execute();
    const status = row.publishedAt ? 'published' : 'draft';
    const saved = await strapi.documents(UIDS.product).findOne({ documentId: row.documentId, status });
    if (validateMembershipSnapshot(saved?.collectionMembershipIds).includes(documentId) ||
      JSON.stringify(validateMembershipSnapshot(saved?.collectionMembershipIds)) !== JSON.stringify(ids)) {
      throw new Error('Collection deletion membership cleanup failed.');
    }
  }
}
