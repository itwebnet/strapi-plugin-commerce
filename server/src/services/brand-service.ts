import { UIDS } from '../uids';
import { brandSnapshotForPublish, productBrandDocumentId } from './product-service';

export type BrandMode = 'keep-products-visible' | 'hide-products' | 'detach-products';
type ProductRow = Record<string, any> & { id: number; documentId: string; brandDocumentId?: string | null };

export type CapturedBrandLifecycle = {
  documentId: string;
  action: 'unpublish' | 'delete' | 'detach-mode';
  behavior?: BrandMode;
  rows: ProductRow[];
};

// Read the other Product associations too: the lifecycle postcondition must
// preserve category, variants, collections and media, not just scalar fields.
const productLifecyclePopulate = { brand: true, category: true, variants: true, collections: true, media: true };

const modes = new Set<BrandMode>(['keep-products-visible', 'hide-products', 'detach-products']);

export function isBrandMode(value: unknown): value is BrandMode {
  return typeof value === 'string' && modes.has(value as BrandMode);
}

export async function savedBrandDraft(strapi: any, documentId: string): Promise<any | undefined> {
  return strapi.documents(UIDS.brand).findOne({ documentId, status: 'draft' });
}

export async function captureBrandLifecycle(strapi: any, documentId: string,
  action: CapturedBrandLifecycle['action'], behavior?: BrandMode): Promise<CapturedBrandLifecycle> {
  const rows: ProductRow[] = [];
  for (const status of ['draft', 'published'] as const) {
    const versionRows: ProductRow[] = await strapi.documents(UIDS.product).findMany({ status, populate: productLifecyclePopulate });
    for (const row of versionRows) {
      const relationId = productBrandDocumentId(row.brand);
      const snapshotId = row.brandDocumentId == null ? null : brandSnapshotForPublish(row.brandDocumentId);
      if (snapshotId === documentId && relationId && relationId !== documentId) {
        throw new Error('Product Brand relation and logical snapshot disagree.');
      }
      if (relationId === documentId && snapshotId && snapshotId !== documentId) {
        throw new Error('Product Brand relation and logical snapshot disagree.');
      }
      if (snapshotId === documentId || relationId === documentId) rows.push(row);
    }
  }
  return { documentId, action, behavior, rows };
}

function comparableProduct(row: Record<string, any>): string {
  const value = { ...row };
  delete value.brand;
  delete value.brandDocumentId;
  return JSON.stringify(value);
}

async function clearProductBrand(strapi: any, row: ProductRow): Promise<void> {
  const transaction = await strapi.db.transaction();
  await strapi.db.entityManager.updateRelations(UIDS.product, row.id, { brand: { set: [] } }, { transaction: transaction.get() });
  const metadata = strapi.db.metadata.get(UIDS.product);
  if (!metadata?.attributes?.brandDocumentId?.columnName) throw new Error('Product brand snapshot metadata is unavailable.');
  await strapi.db.queryBuilder(UIDS.product).update({ brandDocumentId: null }).where({ id: row.id }).execute();
  const status = row.publishedAt ? 'published' : 'draft';
  const saved = await strapi.documents(UIDS.product).findOne({ documentId: row.documentId, status, populate: productLifecyclePopulate });
  if (!saved || saved.id !== row.id || saved.brandDocumentId != null || productBrandDocumentId(saved.brand) != null) {
    throw new Error('Product Brand cleanup postcondition failed.');
  }
  if (comparableProduct(saved) !== comparableProduct(row)) throw new Error('Brand cleanup changed unrelated Product fields or metadata.');
}

export async function applyBrandLifecycle(strapi: any, capture: CapturedBrandLifecycle): Promise<void> {
  const shouldDetach = capture.action === 'delete' || capture.action === 'detach-mode' ||
    (capture.action === 'unpublish' && capture.behavior === 'detach-products');
  if (!shouldDetach) return;
  for (const row of capture.rows) await clearProductBrand(strapi, row);
  for (const status of ['draft', 'published'] as const) {
    const rows: ProductRow[] = await strapi.documents(UIDS.product).findMany({ status, populate: { brand: true } });
    if (rows.some((row) => row.brandDocumentId === capture.documentId || productBrandDocumentId(row.brand) === capture.documentId)) {
      throw new Error('Brand cleanup left a logical Product reference.');
    }
  }
}
