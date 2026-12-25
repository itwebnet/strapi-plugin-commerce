import { normalizeBrandValue } from './catalog-integrity';

export const SLUG_RESERVATION_UID = 'plugin::commerce.slug-reservation';

export type SlugEntityType = 'category' | 'collection' | 'brand' | 'product';
export type SlugCandidate = {
  entityType: SlugEntityType;
  ownerDocumentId: string;
  physicalId: number | string;
  locale?: string | null;
  status: 'draft' | 'published';
  candidateSlug: string;
};
export type SlugOwnerValue = { entityType: SlugEntityType; ownerDocumentId: string; slug: string };

const uidByType: Record<SlugEntityType, string> = {
  category: 'plugin::commerce.category',
  collection: 'plugin::commerce.collection',
  brand: 'plugin::commerce.brand',
  product: 'plugin::commerce.product',
};

export function slugEntityType(uid: string): SlugEntityType | undefined {
  return (Object.entries(uidByType).find(([, modelUid]) => modelUid === uid)?.[0] as SlugEntityType | undefined);
}

export class CatalogSlugReservationConflict extends Error {
  readonly code = 'CATALOG_SLUG_CONFLICT';
  constructor() {
    super('Catalog slug is already reserved by another document.');
    this.name = 'CatalogSlugReservationConflict';
  }
}

function slugKey(entityType: SlugEntityType, value: string): string {
  return `${entityType}\u0000${normalizeBrandValue(value)}`;
}

function comparePhysicalId(left: number | string, right: number | string): number {
  const a = Number(left);
  const b = Number(right);
  return Number.isFinite(a) && Number.isFinite(b) ? a - b : String(left).localeCompare(String(right));
}

/** Allocate missing physical UID values against all existing versions and permanent reservations. */
export function allocateSlugCandidates(candidates: SlugCandidate[], existing: SlugOwnerValue[]): Array<{ entityType: SlugEntityType; physicalId: number | string; slug: string }> {
  const owners = new Map<string, string>();
  for (const row of existing) {
    const key = slugKey(row.entityType, row.slug);
    if (!normalizeBrandValue(row.slug)) continue;
    const owner = owners.get(key);
    if (owner !== undefined && owner !== row.ownerDocumentId) throw new CatalogSlugReservationConflict();
    owners.set(key, row.ownerDocumentId);
  }

  const ordered = [...candidates].filter((row) => normalizeBrandValue(row.candidateSlug)).sort((a, b) =>
    a.entityType.localeCompare(b.entityType) || normalizeBrandValue(a.candidateSlug).localeCompare(normalizeBrandValue(b.candidateSlug)) ||
    a.ownerDocumentId.localeCompare(b.ownerDocumentId) || (a.locale ?? '').localeCompare(b.locale ?? '') ||
    a.status.localeCompare(b.status) || comparePhysicalId(a.physicalId, b.physicalId));

  const allocated: Array<{ entityType: SlugEntityType; physicalId: number | string; slug: string }> = [];
  for (const row of ordered) {
    const candidate = row.candidateSlug.slice(0, 255);
    const owner = owners.get(slugKey(row.entityType, candidate));
    if (owner === undefined || owner === row.ownerDocumentId) {
      owners.set(slugKey(row.entityType, candidate), row.ownerDocumentId);
      allocated.push({ entityType: row.entityType, physicalId: row.physicalId, slug: candidate });
      continue;
    }
    for (let suffix = 1; suffix > 0; suffix += 1) {
      const ending = `-${suffix}`;
      const slug = `${candidate.slice(0, Math.max(0, 255 - ending.length))}${ending}`;
      const key = slugKey(row.entityType, slug);
      const suffixOwner = owners.get(key);
      if (suffixOwner === undefined || suffixOwner === row.ownerDocumentId) {
        owners.set(key, row.ownerDocumentId);
        allocated.push({ entityType: row.entityType, physicalId: row.physicalId, slug });
        break;
      }
      if (suffix === Number.MAX_SAFE_INTEGER) throw new Error('Unable to allocate a unique catalog slug.');
    }
  }
  return allocated;
}

export function normalizeCatalogSlug(value: string): string {
  return normalizeBrandValue(value);
}

export function isValidCatalogSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 255 && /^[A-Za-z0-9._~-]+$/.test(value);
}

export async function findCatalogSlugOwner(strapi: any, entityType: SlugEntityType, slug: string): Promise<string | undefined> {
  const slugKey = normalizeCatalogSlug(slug);
  if (!slugKey) return undefined;
  const row = await strapi.db.query(SLUG_RESERVATION_UID).findOne({ where: { entityType, slugKey } });
  return typeof row?.ownerDocumentId === 'string' ? row.ownerDocumentId : undefined;
}

export async function reserveCatalogSlug(strapi: any, entityType: SlugEntityType, slug: string, ownerDocumentId: string): Promise<void> {
  const slugKey = normalizeCatalogSlug(slug);
  if (!slugKey) throw new CatalogSlugReservationConflict();
  const existing = await strapi.db.query(SLUG_RESERVATION_UID).findOne({ where: { entityType, slugKey } });
  if (existing) {
    if (existing.ownerDocumentId !== ownerDocumentId) throw new CatalogSlugReservationConflict();
    return;
  }
  await strapi.db.query(SLUG_RESERVATION_UID).create({ data: { entityType, slugKey, ownerDocumentId } });
}

async function catalogSlugTaken(strapi: any, entityType: SlugEntityType, slug: string, ownerDocumentId?: string): Promise<boolean> {
  const key = normalizeCatalogSlug(slug);
  for (const status of ['draft', 'published'] as const) {
    const rows = await strapi.documents(uidByType[entityType]).findMany({ status, fields: ['documentId', 'slug'] });
    const conflict = rows.find((row: any) => row.documentId !== ownerDocumentId && normalizeCatalogSlug(row.slug ?? '') === key);
    if (conflict) return true;
  }
  const reservation = await strapi.db.query(SLUG_RESERVATION_UID).findOne({ where: { entityType, slugKey: key } });
  return Boolean(reservation && reservation.ownerDocumentId !== ownerDocumentId);
}

export async function assertCatalogSlugAvailable(strapi: any, entityType: SlugEntityType, slug: unknown,
  ownerDocumentId?: string): Promise<void> {
  if (slug === undefined || slug === null || slug === '') return;
  if (!isValidCatalogSlug(slug) || await catalogSlugTaken(strapi, entityType, slug, ownerDocumentId)) {
    throw new CatalogSlugReservationConflict();
  }
}

export async function allocateGeneratedCatalogSlug(strapi: any, entityType: SlugEntityType, candidate: string,
  ownerDocumentId?: string): Promise<string> {
  if (!isValidCatalogSlug(candidate)) throw new CatalogSlugReservationConflict();
  if (!await catalogSlugTaken(strapi, entityType, candidate, ownerDocumentId)) return candidate;
  for (let suffix = 1; suffix > 0; suffix += 1) {
    const ending = `-${suffix}`;
    const slug = `${candidate.slice(0, 255 - ending.length)}${ending}`;
    if (!await catalogSlugTaken(strapi, entityType, slug, ownerDocumentId)) return slug;
    if (suffix === Number.MAX_SAFE_INTEGER) break;
  }
  throw new CatalogSlugReservationConflict();
}

export async function prepareCatalogSlugInput(strapi: any, uid: string, documentId: string | undefined,
  data: Record<string, any>, clone = false): Promise<void> {
  const entityType = slugEntityType(uid);
  if (!entityType) return;
  const current = documentId ? await strapi.documents(uid).findOne({ documentId, status: 'draft', fields: ['documentId', 'name', 'slug'] }) : undefined;
  const ownerDocumentId = clone ? undefined : documentId;
  const hasInput = Object.hasOwn(data, 'slug') && data.slug !== undefined;
  const supplied = Object.hasOwn(data, 'slug') && data.slug !== undefined && data.slug !== null && data.slug !== '';
  if (!supplied && typeof current?.slug === 'string' && current.slug &&
    (hasInput || Object.hasOwn(data, 'name'))) data.slug = current.slug;
  if (!supplied && !current?.slug) {
    const name = Object.hasOwn(data, 'name') ? data.name : current?.name;
    if (typeof name === 'string' && normalizeCatalogSlug(name)) {
      const generated = await strapi.plugin('content-manager').service('uid').generateUIDField({
        contentTypeUID: uid, field: 'slug', data: { name },
      });
      if (typeof generated === 'string' && generated) {
        data.slug = await allocateGeneratedCatalogSlug(strapi, entityType, generated, ownerDocumentId);
      }
    }
    if (!data.slug && hasInput) data.slug = null;
  }
  const value = supplied ? data.slug : current?.slug ?? data.slug;
  await assertCatalogSlugAvailable(strapi, entityType, value, ownerDocumentId);
}

export const slugReservationModel = {
  uid: SLUG_RESERVATION_UID,
  singularName: 'commerce_slug_reservation',
  tableName: 'commerce_slug_reservations',
  attributes: {
    id: { type: 'increments' },
    entityType: { type: 'string' },
    slugKey: { type: 'string' },
    ownerDocumentId: { type: 'string' },
  },
  indexes: [{
    name: 'commerce_slug_reservations_type_key_unique',
    columns: ['entity_type', 'slug_key'],
    type: 'unique',
  }],
} as const;
