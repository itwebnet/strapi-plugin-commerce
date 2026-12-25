import { UIDS } from '../uids';
import { withCatalogTransaction } from './catalog-transaction';
import {
  allocateSlugCandidates,
  isValidCatalogSlug,
  normalizeCatalogSlug,
  reserveCatalogSlug,
  SLUG_RESERVATION_UID,
  type SlugCandidate,
  type SlugEntityType,
  type SlugOwnerValue,
} from './catalog-slug-reservation';

const BACKFILL_MARKER = 'catalog-slug-backfill-v1';
const PRODUCT_BACKFILL_MARKER = 'catalog-product-slug-backfill-v1';
const catalogModels: Array<{ entityType: SlugEntityType; uid: string }> = [
  { entityType: 'category', uid: UIDS.category },
  { entityType: 'collection', uid: UIDS.collection },
  { entityType: 'brand', uid: UIDS.brand },
];
const productModels: Array<{ entityType: SlugEntityType; uid: string }> = [
  { entityType: 'product', uid: UIDS.product },
];

type PhysicalCatalogRow = {
  id: number | string;
  documentId: string;
  locale?: string | null;
  name?: unknown;
  slug?: unknown;
  publishedAt?: unknown;
  entityType: SlugEntityType;
  uid: string;
};

function rowStatus(row: PhysicalCatalogRow): 'draft' | 'published' {
  return row.publishedAt ? 'published' : 'draft';
}

function compareRows(a: PhysicalCatalogRow, b: PhysicalCatalogRow): number {
  const leftId = Number(a.id);
  const rightId = Number(b.id);
  const idOrder = Number.isFinite(leftId) && Number.isFinite(rightId)
    ? leftId - rightId : String(a.id).localeCompare(String(b.id));
  return a.entityType.localeCompare(b.entityType) || a.documentId.localeCompare(b.documentId) ||
    (a.locale ?? '').localeCompare(b.locale ?? '') || rowStatus(a).localeCompare(rowStatus(b)) || idOrder;
}

async function physicalRows(strapi: any, entityType: SlugEntityType, uid: string): Promise<PhysicalCatalogRow[]> {
  const metadata = strapi.db.metadata.get(uid);
  if (!metadata?.tableName || !metadata?.attributes?.slug?.columnName) {
    throw new Error(`Catalog slug metadata is unavailable for ${entityType}.`);
  }
  const select = ['id', 'documentId', 'name', 'slug', 'publishedAt'];
  if (metadata.attributes.locale?.columnName) select.push('locale');
  const rows = await strapi.db.query(uid).findMany({ select });
  return rows.map((row: any) => ({ ...row, entityType, uid }));
}

function existingValues(rows: PhysicalCatalogRow[], reservations: any[]): SlugOwnerValue[] {
  const values: SlugOwnerValue[] = [];
  for (const row of rows) {
    if (typeof row.slug === 'string' && normalizeCatalogSlug(row.slug)) {
      values.push({ entityType: row.entityType, ownerDocumentId: row.documentId, slug: row.slug });
    }
  }
  for (const row of reservations) {
    if (typeof row.entityType === 'string' && typeof row.ownerDocumentId === 'string' && typeof row.slugKey === 'string') {
      values.push({ entityType: row.entityType, ownerDocumentId: row.ownerDocumentId, slug: row.slugKey });
    }
  }
  return values;
}

async function generateCandidates(strapi: any, rows: PhysicalCatalogRow[]): Promise<SlugCandidate[]> {
  const service = strapi.plugin('content-manager').service('uid');
  const generated: SlugCandidate[] = [];
  for (const row of [...rows].sort(compareRows)) {
    if (row.entityType === 'brand' || (typeof row.slug === 'string' && normalizeCatalogSlug(row.slug)) ||
      typeof row.name !== 'string' || !normalizeCatalogSlug(row.name)) continue;
    const candidateSlug = await service.generateUIDField({
      contentTypeUID: row.uid,
      field: 'slug',
      data: { name: row.name },
      ...(row.locale ? { locale: row.locale } : {}),
    });
    if (typeof candidateSlug === 'string' && normalizeCatalogSlug(candidateSlug)) {
      generated.push({ entityType: row.entityType, ownerDocumentId: row.documentId, physicalId: row.id,
        locale: row.locale, status: rowStatus(row), candidateSlug });
    }
  }
  return generated;
}

async function updatePhysicalSlug(strapi: any, trx: any, row: PhysicalCatalogRow, slug: string): Promise<void> {
  const metadata = strapi.db.metadata.get(row.uid);
  const idColumn = metadata?.attributes?.id?.columnName ?? 'id';
  const slugColumn = metadata?.attributes?.slug?.columnName;
  if (!metadata?.tableName || !slugColumn) throw new Error(`Catalog slug metadata is unavailable for ${row.entityType}.`);
  const updated = await trx(metadata.tableName).where({ [idColumn]: row.id }).update({ [slugColumn]: slug });
  if (updated !== 1) throw new Error(`Catalog slug backfill could not update physical ${row.entityType} row ${String(row.id)}.`);
  row.slug = slug;
}

async function backfillModels(strapi: any, models: Array<{ entityType: SlugEntityType; uid: string }>, marker: string): Promise<void> {
  const store = strapi.store({ type: 'plugin', name: 'commerce' });
  await withCatalogTransaction(strapi, 'exclusive', async (trx) => {
    if (await store.get({ key: marker }) === true) return;

    const rows: PhysicalCatalogRow[] = [];
    for (const { entityType, uid } of models) rows.push(...await physicalRows(strapi, entityType, uid));
    const reservationQuery = strapi.db.query(SLUG_RESERVATION_UID);
    const reservations = await reservationQuery.findMany({ select: ['entityType', 'slugKey', 'ownerDocumentId'] });
    const occupied = existingValues(rows, reservations);
    const candidates = await generateCandidates(strapi, rows);
    const allocations = allocateSlugCandidates(candidates, occupied);
    const uidByType = new Map(models.map(({ entityType, uid }) => [entityType, uid]));

    for (const allocation of allocations) {
      const candidate = candidates.find((row) => row.entityType === allocation.entityType &&
        String(row.physicalId) === String(allocation.physicalId));
      if (!candidate) throw new Error(`Catalog slug allocation lost physical row ${String(allocation.physicalId)}.`);
      const row = rows.find((item) => item.uid === uidByType.get(candidate.entityType) && String(item.id) === String(candidate.physicalId));
      if (!row) throw new Error(`Catalog slug allocation references unknown physical row ${String(candidate.physicalId)}.`);
      await updatePhysicalSlug(strapi, trx, row, allocation.slug);
    }

    for (const row of rows) {
      if (row.entityType === 'product' && rowStatus(row) === 'published' && !isValidCatalogSlug(row.slug)) {
        throw new Error(`Published Product row ${String(row.id)} requires a valid catalog slug.`);
      }
      if (rowStatus(row) === 'published' && typeof row.slug === 'string' && normalizeCatalogSlug(row.slug)) {
        await reserveCatalogSlug(strapi, row.entityType, row.slug, row.documentId);
      }
    }
    await store.set({ key: marker, value: true });
  });
}

export async function backfillCatalogSlugs(strapi: any): Promise<void> {
  await backfillModels(strapi, catalogModels, BACKFILL_MARKER);
}

export async function backfillProductSlugs(strapi: any): Promise<void> {
  await backfillModels(strapi, productModels, PRODUCT_BACKFILL_MARKER);
}
