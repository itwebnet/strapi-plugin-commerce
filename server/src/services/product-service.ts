import { canReparent, hasCompleteStoredVariant, type Snapshot } from './catalog-integrity';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { issue } from './errors';
import { UIDS } from '../uids';

export type BrandAssignmentTarget = { documentId: string; publishedAt?: string | null; unpublishBehavior: string };

export function productBrandDocumentId(relation: unknown): string | null | undefined {
  if (relation === undefined) return undefined;
  if (relation === null) return null;
  if (!relation || typeof relation !== 'object' || Array.isArray(relation)) return undefined;
  const documentId = (relation as Record<string, unknown>).documentId;
  return typeof documentId === 'string' && documentId.length > 0 ? documentId : undefined;
}

export function discardCallerBrandSnapshot(data: Record<string, unknown>): void {
  delete data.brandDocumentId;
}

export function brandSnapshotForPublish(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !value) throw new Error('Malformed Product brand snapshot.');
  return value;
}

export function brandDraftAnchorForDiscard(draftDocumentId: unknown, publishedDocumentId: unknown): string | null | undefined {
  if (publishedDocumentId === null || publishedDocumentId === undefined) return draftDocumentId === null ? null : undefined;
  return typeof publishedDocumentId === 'string' && draftDocumentId === publishedDocumentId ? publishedDocumentId : undefined;
}

export function validateBrandAssignment(brand: BrandAssignmentTarget | undefined) {
  if (brand && !['keep-products-visible', 'hide-products', 'detach-products'].includes(brand.unpublishBehavior)) {
    return [issue('brand', 'Brand unpublish behavior is invalid.', 'RELATIONSHIP_CONFLICT')];
  }
  if (brand && !brand.publishedAt && brand.unpublishBehavior === 'detach-products') {
    return [issue('brand', 'Products cannot be associated with an unpublished Detach brand.', 'RELATIONSHIP_CONFLICT')];
  }
  return [];
}

export async function stampDraftBrand(strapi: any, documentId: string): Promise<string | null> {
  const product = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft', populate: { brand: true } });
  if (!product?.id) throw new Error('Saved Product draft is unavailable.');
  const documentIdFromRelation = productBrandDocumentId(product.brand);
  if (documentIdFromRelation === undefined) throw new Error('Saved Product Brand relation has no logical identity.');
  const metadata = strapi.db.metadata.get(UIDS.product);
  if (!metadata?.attributes?.brandDocumentId?.columnName) throw new Error('Product brand snapshot metadata is unavailable.');
  await strapi.db.queryBuilder(UIDS.product).update({ brandDocumentId: documentIdFromRelation }).where({ id: product.id }).execute();
  const saved = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft' });
  if ((saved?.brandDocumentId ?? null) !== documentIdFromRelation) throw new Error('Draft Product brand snapshot postcondition failed.');
  return documentIdFromRelation;
}

export async function restoreDraftBrand(strapi: any, documentId: string, publishedDocumentId: unknown): Promise<string | null> {
  const logicalId = brandSnapshotForPublish(publishedDocumentId);
  const product = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft' });
  if (!product?.id) throw new Error('Discarded Product draft is unavailable.');
  let anchor: any;
  if (logicalId) {
    anchor = await strapi.documents(UIDS.brand).findOne({ documentId: logicalId, status: 'draft' });
    if (!anchor?.id || anchor.documentId !== logicalId) throw new Error('Published Product Brand lost its retained draft anchor.');
  }
  const transaction = await strapi.db.transaction();
  await strapi.db.entityManager.updateRelations(UIDS.product, product.id,
    { brand: { set: anchor ? [{ id: anchor.id }] : [] } }, { transaction: transaction.get() });
  await strapi.db.queryBuilder(UIDS.product).update({ brandDocumentId: logicalId }).where({ id: product.id }).execute();
  const saved = await strapi.documents(UIDS.product).findOne({ documentId, status: 'draft', populate: { brand: true } });
  if (!saved || productBrandDocumentId(saved.brand) !== logicalId || (saved.brandDocumentId ?? null) !== logicalId) {
    throw new Error('Discarded Product Brand restoration failed.');
  }
  return logicalId;
}

export function validateProduct(candidate: Record<string, any>, snapshots: Snapshot[], definitions: AttributeDefinition[], categoryId: string, publish: boolean) {
  const errors = [] as ReturnType<typeof issue>[];
  if (candidate.name !== undefined && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'Must not be blank.', 'ATTRIBUTE_VALUE_INVALID'));
  if (publish && (typeof candidate.name !== 'string' || !candidate.name.trim())) errors.push(issue('name', 'A nonblank product name is required.', 'INCOMPLETE_PUBLICATION'));
  errors.push(...validateAttributeMap(candidate.attributes, definitions, categoryId, 'product', publish));
  if (publish && !hasCompleteStoredVariant(candidate.variants ?? [])) errors.push(issue('variants', 'Product publication requires one complete stored variant.', 'INCOMPLETE_PUBLICATION'));
  if (snapshots.length) errors.push(...canReparent(snapshots, categoryId));
  return errors;
}
