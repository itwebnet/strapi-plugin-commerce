import { UIDS } from '../uids';
import { createHostValidationError, issue, registerValidationContext, type CatalogErrorItem } from './errors';
import { decodeAttributeMapInput, validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { classifyCatalogUid, findSkuConflict, findBrandConflict, normalizeBrandValue, resolveMediaAssociationIds,
  validateBrandFields, validateMediaFileKinds, validateRelationCandidate } from './catalog-integrity';
import { validateDefinitionSave, validateDefinitionDelete } from './attribute-definition-service';
import { validateCategory, validateCategoryHierarchy, validateCategoryDelete, nextCategorySortOrder } from './category-service';
import { validateProduct, discardCallerBrandSnapshot, productBrandDocumentId, restoreDraftBrand, stampDraftBrand,
  validateBrandAssignment, brandSnapshotForPublish } from './product-service';
import { validateVariant } from './variant-service';
import { canonicalMembershipIds, collectionIdsFromRelation, discardCallerMembershipSnapshot, removeDeletedCollectionMembership, restoreDraftMembership,
  stampDraftMembership, validateCollectionName, validateMembershipSnapshot } from './collection-service';
import { withCatalogTransaction } from './catalog-transaction';
import { assertNativeCategoryPlacementAccess } from './category-tree-admin';
import { applyBrandLifecycle, captureBrandLifecycle, isBrandMode, savedBrandDraft, type CapturedBrandLifecycle } from './brand-service';
import { assertCatalogSlugAvailable, CatalogSlugReservationConflict, isValidCatalogSlug, prepareCatalogSlugInput, reserveCatalogSlug, slugEntityType } from './catalog-slug-reservation';

type StrapiLike = {
  documents: ((uid: string) => any) & { use: (middleware: (context: any, next: () => Promise<any>) => Promise<any>) => void };
  plugin: (name: string) => { service: (name: string) => { create: (args: { userAbility: unknown; model: string }) => {
    can: (action: string, entity?: unknown, field?: string) => boolean;
    sanitizeOutput: (entity: unknown, options?: { action?: string }) => Promise<Record<string, unknown>>;
  } } };
  db: any;
  contentTypes: Record<string, any>;
  dirs: { app: { root: string } };
};

const mutatingActions = new Set([
  'create', 'update', 'delete', 'publish', 'unpublish', 'discardDraft', 'clone',
]);
const inverseFields: Record<string, string[]> = {
  [UIDS.category]: ['products'],
  [UIDS.product]: ['variants'],
};
function populateFor(uid: string): Record<string, unknown> {
  if (uid === UIDS.collection) return {};
  if (uid === UIDS.brand) return { logo: true };
  if (uid === UIDS.category) return { products: true, media: true };
  if (uid === UIDS.product) return { category: true, variants: true, collections: true, media: true, brand: true };
  if (uid === UIDS.variant) return { product: { populate: { category: true } }, media: true };
  return { category: true };
}

async function sequential<T, R>(items: readonly T[], callback: (item: T) => Promise<R>): Promise<R[]> {
  const result: R[] = [];
  for (const item of items) result.push(await callback(item));
  return result;
}

async function guardSlugOperation(strapi: StrapiLike, operation: () => Promise<void>): Promise<void> {
  try { await operation(); }
  catch (error) {
    if (error instanceof CatalogSlugReservationConflict) {
      throw await createHostValidationError(strapi.dirs.app.root, [issue('slug', 'Catalog slug is already in use.', 'SLUG_CONFLICT')]);
    }
    throw error;
  }
}

function referencedErrors(errors: CatalogErrorItem[], uid: string, row: any, field = 'attributes'): CatalogErrorItem[] {
  if (typeof row?.documentId !== 'string') return errors;
  const status = row.publishedAt ? 'published' as const : 'draft' as const;
  return errors.map((error) => ({ ...error, references: [{ uid, documentId: row.documentId, field, status }] }));
}

async function findAll(strapi: StrapiLike, uid: string, params: Record<string, unknown> = {}): Promise<any[]> {
  // Pinned Document Service findMany forwards directly to Query Engine;
  // page/pageSize are not consumed by that engine. No implicit REST cap applies.
  return strapi.documents(uid).findMany(params);
}

async function allRows(strapi: StrapiLike, uid: string, status?: 'draft' | 'published', populate?: unknown): Promise<any[]> {
  return findAll(strapi, uid, { ...(status ? { status } : {}), ...(populate ? { populate } : {}) });
}

// A retained published child's physical parent link can be absent while the
// parent is unpublished. Its unchanged draft relation supplies logical scope
// for validation only, never for public projection.
async function logicalRows(strapi: StrapiLike, uid: string, status: 'draft' | 'published'): Promise<any[]> {
  const rows = await allRows(strapi, uid, status, populateFor(uid));
  if (uid !== UIDS.product && uid !== UIDS.variant) return rows;
  const drafts = status === 'draft' ? rows : await allRows(strapi, uid, 'draft', populateFor(uid));
  const byId = new Map(drafts.map((row) => [row.documentId, row]));
  if (uid === UIDS.product) return rows.map((row) => ({ ...row, category: row.category ?? byId.get(row.documentId)?.category }));
  const products = await allRows(strapi, UIDS.product, 'draft', { category: true });
  const productById = new Map(products.map((row) => [row.documentId, row]));
  return rows.map((row) => {
    const parent = row.product ?? byId.get(row.documentId)?.product;
    const category = parent?.category ?? productById.get(parent?.documentId)?.category;
    return { ...row, product: parent ? { ...parent, category } : undefined };
  });
}

async function definitionsFor(strapi: StrapiLike, categoryId: string): Promise<AttributeDefinition[]> {
  const rows = await findAll(strapi, UIDS.definition, { filters: { category: { documentId: categoryId } }, populate: { category: true } });
  return rows.map((row: any) => ({ documentId: row.documentId, categoryId, key: row.key, level: row.level, valueType: row.valueType, required: row.required, displayName: row.displayName, allowedValues: row.allowedValues }));
}

async function definitionRows(strapi: StrapiLike): Promise<AttributeDefinition[]> {
  const rows = await allRows(strapi, UIDS.definition, undefined, { category: true });
  return rows.map((row) => ({ documentId: row.documentId, categoryId: row.category?.documentId, key: row.key,
    level: row.level, valueType: row.valueType, required: row.required, displayName: row.displayName, allowedValues: row.allowedValues }));
}

async function resolveTarget(strapi: StrapiLike, parentUid: string, target: any): Promise<string | undefined> {
  if (typeof target === 'string') {
    const draft = await strapi.documents(parentUid).findOne({ documentId: target, status: 'draft' });
    if (draft) return draft.documentId;
    const published = await strapi.documents(parentUid).findOne({ documentId: target, status: 'published' });
    if (published) return published.documentId;
    if (!/^\d+$/.test(target)) return undefined;
    const row = await strapi.db.query(parentUid).findOne({ where: { id: target }, select: ['documentId'] });
    return row?.documentId;
  }
  if (typeof target === 'number') {
    const row = await strapi.db.query(parentUid).findOne({ where: { id: target }, select: ['documentId'] });
    return row?.documentId;
  }
  if (!target || typeof target !== 'object') return undefined;
  if (typeof target.documentId === 'string') {
    const draft = await strapi.documents(parentUid).findOne({ documentId: target.documentId, status: 'draft' });
    const logical = draft ?? await strapi.documents(parentUid).findOne({ documentId: target.documentId, status: 'published' });
    if (!logical) return undefined;
    if (target.id !== undefined) {
      const row = await strapi.db.query(parentUid).findOne({ where: { id: target.id }, select: ['documentId'] });
      if (row?.documentId !== logical.documentId) return undefined;
    }
    return logical.documentId;
  }
  if (target.id !== undefined) {
    const row = await strapi.db.query(parentUid).findOne({ where: { id: target.id }, select: ['documentId'] });
    return row?.documentId;
  }
  return undefined;
}

async function resolveRelation(strapi: StrapiLike, parentUid: string, currentId: string | undefined, command: any,
  field: string, required: boolean): Promise<{ target?: string; errors: CatalogErrorItem[] }> {
  const toTargets = async (value: any): Promise<any> => {
    if (value === null || value === undefined) return value;
    if (typeof value !== 'object') return { documentId: await resolveTarget(strapi, parentUid, value) };
    if (Array.isArray(value)) return sequential(value, async (target) => ({ documentId: await resolveTarget(strapi, parentUid, target) }));
    const result = { ...value };
    if ((value.documentId !== undefined || value.id !== undefined) &&
      ['connect', 'disconnect', 'set'].some((key) => Object.hasOwn(value, key))) {
      return { documentId: undefined };
    }
    for (const key of ['connect', 'disconnect', 'set']) {
      if (value[key] !== undefined) {
        const targets = Array.isArray(value[key]) ? value[key] : [value[key]];
        result[key] = await sequential(targets, async (target: any) => ({ documentId: await resolveTarget(strapi, parentUid, target) }));
      }
    }
    if (value.documentId || value.id !== undefined) return { documentId: await resolveTarget(strapi, parentUid, value) };
    return result;
  };
  const resolved = await toTargets(command);
  const physical = new Map<string, string>();
  const walk = (value: any): void => {
    if (!value || typeof value !== 'object') return;
    if (typeof value.documentId === 'string') physical.set(value.documentId, value.documentId);
    if (Array.isArray(value)) { value.forEach(walk); return; }
    for (const nested of Object.values(value)) walk(nested);
  };
  walk(resolved);
  const normalize = (value: any): any => {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(normalize);
    if (typeof value.documentId === 'string') return { documentId: value.documentId };
    return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, Array.isArray(nested) ? nested.map(normalize) : nested]));
  };
  return validateRelationCandidate(currentId, normalize(resolved), physical, field, required);
}

function relationDocumentId(value: any): string | undefined {
  if (typeof value?.documentId === 'string') return value.documentId;
  return undefined;
}

export async function validateMediaAssociationCandidate(strapi: any, uid: string, currentMedia: unknown,
  command: unknown, supplied: boolean, publish: boolean): Promise<CatalogErrorItem[]> {
  const kind = classifyCatalogUid(uid);
  if (!['category', 'product', 'variant'].includes(kind) || (!supplied && !publish)) return [];
  const allowed = kind === 'variant' ? ['image', 'video'] as const : ['image'] as const;
  const ids = resolveMediaAssociationIds(currentMedia, supplied ? command : undefined);
  if (!ids) return [issue('media', 'Media associations must identify valid Upload files.', 'MEDIA_TYPE_CONFLICT')];
  if (!ids.length) return [];
  const rows = await strapi.db.query('plugin::upload.file').findMany({ where: { id: { $in: ids } }, select: ['id', 'mime'] });
  const byId = new Map<number, { id: number; mime?: string | null }>((rows ?? []).map((row: any) => [Number(row.id), row]));
  const files = ids.map((id) => byId.get(id) ?? { id });
  if (validateMediaFileKinds(files, allowed).length) {
    return [issue('media', 'Media must reference existing files of an allowed type.', 'MEDIA_TYPE_CONFLICT')];
  }
  return [];
}

async function unchangedInverseEcho(strapi: StrapiLike, uid: string, value: any, current: any): Promise<boolean> {
  const currentIds = [...new Set((current ?? []).map((item: any) => item.documentId).filter(Boolean))].sort();
  const targetIds = async (value: any): Promise<string[] | undefined> => {
    const items = value == null ? [] : Array.isArray(value) ? value : [value];
    const ids = await sequential(items, (item) => resolveTarget(strapi, uid, item));
    return ids.some((id) => !id) ? undefined : [...new Set(ids as string[])].sort();
  };
  if (Array.isArray(value)) return JSON.stringify(await targetIds(value)) === JSON.stringify(currentIds);
  if (!value || typeof value !== 'object') return false;
  if (value.set !== undefined && (value.connect !== undefined || value.disconnect !== undefined)) return false;
  if (value.set !== undefined) return JSON.stringify(await targetIds(value.set)) === JSON.stringify(currentIds);
  if (value.connect !== undefined || value.disconnect !== undefined) {
    const connect = await targetIds(value.connect ?? []);
    const disconnect = await targetIds(value.disconnect ?? []);
    return Boolean(connect && disconnect && connect.every((id) => currentIds.includes(id)) && disconnect.every((id) => !currentIds.includes(id)));
  }
  return false;
}

async function relationCandidate(strapi: StrapiLike, uid: string, field: 'category' | 'product' | 'brand', data: Record<string, any>, current: any,
  parentUid: string, required = true): Promise<{ target?: string; errors: CatalogErrorItem[] }> {
  if (!Object.hasOwn(data, field)) return { target: relationDocumentId(current?.[field]), errors: [] };
  const resolved = await resolveRelation(strapi, parentUid, relationDocumentId(current?.[field]), data[field], field, required);
  if (!resolved.errors.length && resolved.target) {
    // Use the canonical logical target so native Document Service selects
    // the correct version (including the non-D&P definition's draft anchor).
    data[field] = { set: [{ documentId: resolved.target }] };
  }
  return resolved;
}

async function completeVariants(strapi: StrapiLike, productId: string, categoryId: string, definitions: AttributeDefinition[]): Promise<any[]> {
  const variants = (await sequential(['draft', 'published'] as const, (status) => logicalRows(strapi, UIDS.variant, status))).flat()
    .filter((row) => row.product?.documentId === productId);
  return variants.filter((variant) => variant.product?.category?.documentId === categoryId &&
    validateVariant(variant, [], definitions, categoryId, true).length === 0).map((variant) => ({ ...variant, complete: true }));
}

async function productHasCompleteVariant(strapi: StrapiLike, productId: string, categoryId: string,
  definitions: AttributeDefinition[], replacement?: { documentId?: string; candidate: any; replacePublished: boolean },
  excludedIds: string[] = []): Promise<boolean> {
  const rows = (await sequential(['draft', 'published'] as const, async (status) =>
    (await logicalRows(strapi, UIDS.variant, status)).map((item) => ({ ...item, __snapshot: status }))))
    .flat().filter((row) => row.product?.documentId === productId && row.product?.category?.documentId === categoryId);
  const remaining = rows.filter((row) => !excludedIds.includes(row.documentId) &&
    !(replacement?.documentId === row.documentId && (row.__snapshot === 'draft' || replacement?.replacePublished)));
  if (replacement && replacement.candidate.product?.documentId === productId && replacement.candidate.product?.category?.documentId === categoryId) {
    remaining.push(replacement.candidate);
  }
  return remaining.some((row) => validateVariant(row, [], definitions, categoryId, true).length === 0);
}

async function validateRetainedVariantState(strapi: StrapiLike, affectedProductIds: string[],
  replacement: { documentId?: string; candidate: any; replacePublished: boolean } | undefined,
  excludedIds: string[] = []): Promise<void> {
  for (const productId of [...new Set(affectedProductIds.filter(Boolean))]) {
    const product = await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } });
    if (!product) continue;
    const draft = await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'draft', populate: { category: true } });
    const categoryId = product.category?.documentId ?? draft?.category?.documentId;
    if (!categoryId) throw await createHostValidationError(strapi.dirs.app.root, [issue('category', 'Retained published product has no logical category.', 'RELATIONSHIP_CONFLICT')]);
    const definitions = await definitionsFor(strapi, categoryId);
    if (!(await productHasCompleteVariant(strapi, productId, categoryId, definitions, replacement, excludedIds))) {
      throw await createHostValidationError(strapi.dirs.app.root, [{ ...issue('variants', 'A retained published product must keep a complete stored variant.', 'INCOMPLETE_PUBLICATION'),
        references: [{ uid: UIDS.product, documentId: productId, field: 'variants', status: 'published' }] }]);
    }
  }
}

async function validateRecord(strapi: StrapiLike, uid: string, documentId: string | undefined, data: Record<string, any>, status: string | undefined, clone = false): Promise<void> {
  if (uid === UIDS.collection) {
    const current = documentId ? await strapi.documents(uid).findOne({ documentId, status: 'draft' }) : undefined;
    const name = Object.hasOwn(data, 'name') ? data.name : current?.name;
    if (!validateCollectionName(name)) throw await createHostValidationError(strapi.dirs.app.root, [issue('name', 'Collection name must not be blank.', 'COLLECTION_INVALID')]);
    return;
  }
  if (uid === UIDS.product) {
    discardCallerMembershipSnapshot(data);
    discardCallerBrandSnapshot(data);
  }
  const current = documentId ? await strapi.documents(uid).findOne({ documentId, ...(uid === UIDS.definition ? {} : {status: 'draft'}), populate: populateFor(uid) }) : undefined;
  if (uid === UIDS.category) {
    const oldParent = current?.parentDocumentId ?? null;
    const nextParent = Object.hasOwn(data, 'parentDocumentId') ? data.parentDocumentId ?? null : oldParent;
    if (clone || !current || oldParent !== nextParent) {
      const siblings = await allRows(strapi, UIDS.category, 'draft');
      data.sortOrder = nextCategorySortOrder(siblings, nextParent, clone ? undefined : documentId);
    }
    if (status !== 'published' && status !== 'publish' &&
      (clone || Object.hasOwn(data, 'parentDocumentId') || Object.hasOwn(data, 'sortOrder'))) {
      try {
        await assertNativeCategoryPlacementAccess(strapi, await allRows(strapi, UIDS.category, 'draft'), current, data, clone);
      } catch {
        throw await createHostValidationError(strapi.dirs.app.root, [issue('parentDocumentId', 'Category placement is unavailable.', 'RELATIONSHIP_CONFLICT')]);
      }
    }
  }
  // Content Manager sends edited JSON fields as serialized text. Normalize
  // only the supplied map before validation and pass that same object to
  // native persistence. Stored snapshots and individual values stay strict.
  if (uid !== UIDS.definition && Object.hasOwn(data, 'attributes')) {
    data.attributes = decodeAttributeMapInput(data.attributes);
  }
  const candidate = { ...(uid === UIDS.definition ? { required: false } : {}), ...(current ?? {}), ...data };
  // Omitted names on incomplete native drafts are stored as null. Explicit
  // caller-supplied null still reaches validation and is rejected.
  if (!Object.hasOwn(data, 'name') && candidate.name === null) delete candidate.name;
  const publish = status === 'published' || status === 'publish';
  const errors: CatalogErrorItem[] = [];

  if (uid === UIDS.brand) {
    errors.push(...validateBrandFields(candidate, publish));
    const mode = !current && !Object.hasOwn(data, 'unpublishBehavior') ? 'keep-products-visible' : candidate.unpublishBehavior;
    if (!isBrandMode(mode)) {
      errors.push(issue('unpublishBehavior', 'Brand unpublish behavior is invalid.', 'RELATIONSHIP_CONFLICT'));
    }
    const versions = [await allRows(strapi, UIDS.brand, 'draft'), await allRows(strapi, UIDS.brand, 'published')].flat();
    for (const field of ['name', 'slug'] as const) {
      const value = candidate[field];
      if (typeof value !== 'string' || !normalizeBrandValue(value)) continue;
      const conflict = findBrandConflict({ documentId: clone ? '__new__' : documentId ?? '__new__', value },
        versions.filter((row) => typeof row[field] === 'string').map((row) => ({ documentId: row.documentId, value: row[field] })));
      if (conflict) errors.push({ ...issue(field, `Brand ${field} is already in use.`, 'RELATIONSHIP_CONFLICT'),
        references: [{ uid: UIDS.brand, documentId: conflict.documentId, field }] });
    }
  }

  if (uid === UIDS.product && publish) {
    try {
      const savedIds = validateMembershipSnapshot(current?.collectionMembershipIds);
      const relationIds = await collectionIdsFromRelation(current?.collections ?? []);
      if (JSON.stringify(savedIds) !== JSON.stringify(relationIds)) errors.push(issue('collections', 'Saved collection selection is inconsistent.', 'RELATIONSHIP_CONFLICT'));
    } catch { errors.push(issue('collections', 'Saved collection selection is invalid.', 'RELATIONSHIP_CONFLICT')); }
  }

  for (const field of inverseFields[uid] ?? []) {
    if (Object.hasOwn(data, field)) {
      const targetUid = uid === UIDS.category ? UIDS.product : UIDS.variant;
      if (!(await unchangedInverseEcho(strapi, targetUid, data[field], current?.[field]))) {
        errors.push(issue(field, 'Inverse relations are read-only.', 'RELATIONSHIP_CONFLICT'));
      } else {
        // An unchanged UI echo is not a request to rewrite native joins.
        delete data[field];
      }
    }
  }
  if (!documentId && publish) errors.push(issue('status', 'Create drafts first, then use an authorized Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED'));

  errors.push(...await validateMediaAssociationCandidate(strapi, uid, current?.media, data.media,
    Object.hasOwn(data, 'media'), publish));

  if (uid === UIDS.brand) {
    // Brand validation above is independent of Product/category graph rules.
  } else if (uid === UIDS.category) {
    const categoryId = clone ? '__new__' : documentId ?? '__new__';
    const defs = await definitionsFor(strapi, categoryId);
    errors.push(...validateCategory(candidate, defs, categoryId, publish));
    const snapshot = (row: any) => ({ documentId: row.documentId, parentDocumentId: row.parentDocumentId ?? null,
      sortOrder: row.sortOrder, publishedAt: row.publishedAt ?? null });
    const draftCategories = await allRows(strapi, UIDS.category, 'draft');
    errors.push(...validateCategoryHierarchy(draftCategories.map(snapshot), snapshot({ ...candidate, documentId: categoryId,
      publishedAt: current?.publishedAt })));
    if (publish) {
      const publishedCategories = await allRows(strapi, UIDS.category, 'published');
      errors.push(...validateCategoryHierarchy(publishedCategories.map(snapshot), snapshot({ ...candidate, documentId: categoryId,
        publishedAt: current?.publishedAt ?? 'pending-publication' }), { requirePublishedAncestors: true }));
    }
  } else if (uid === UIDS.definition) {
    const parent = await relationCandidate(strapi, uid, 'category', data, current, UIDS.category);
    errors.push(...parent.errors);
    const categoryId = parent.target;
    if (!categoryId) errors.push(issue('category', 'A logical category is required.', 'RELATIONSHIP_CONFLICT'));
    if (typeof candidate.key !== 'string' || typeof candidate.level !== 'string' || typeof candidate.valueType !== 'string' || typeof candidate.required !== 'boolean') {
      errors.push(issue('valueType', 'All definition fields must have their declared type.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
    } else if (categoryId) {
      const definitions = await definitionRows(strapi);
      const typed = { documentId: clone ? undefined : documentId, categoryId, key: candidate.key, level: candidate.level,
        valueType: candidate.valueType, required: candidate.required, displayName: candidate.displayName, allowedValues: candidate.allowedValues } as AttributeDefinition;
      const [categoriesDraft, categoriesPublished, productsDraft, productsPublished, variantsDraft, variantsPublished] = [
        await allRows(strapi, UIDS.category, 'draft'), await allRows(strapi, UIDS.category, 'published'),
        await logicalRows(strapi, UIDS.product, 'draft'), await logicalRows(strapi, UIDS.product, 'published'),
        await logicalRows(strapi, UIDS.variant, 'draft'), await logicalRows(strapi, UIDS.variant, 'published'),
      ];
      const byLevel = candidate.level === 'category' ? [categoriesDraft, categoriesPublished]
        : candidate.level === 'product' ? [productsDraft, productsPublished] : [variantsDraft, variantsPublished];
      const affected = byLevel.flat().filter((row) => (candidate.level === 'category' ? row.documentId :
        candidate.level === 'product' ? row.category?.documentId : row.product?.category?.documentId) === categoryId)
        .map((row) => ({ documentId: row.documentId, attributes: row.attributes,
          uid: candidate.level === 'category' ? UIDS.category : candidate.level === 'product' ? UIDS.product : UIDS.variant,
          status: row.publishedAt ? 'published' as const : 'draft' as const }));
      if (!clone && current && (current.key !== candidate.key || current.level !== candidate.level || relationDocumentId(current.category) !== categoryId)) {
        const oldIndexes = current.level === 'category' ? [categoriesDraft, categoriesPublished]
          : current.level === 'product' ? [productsDraft, productsPublished] : [variantsDraft, variantsPublished];
        const oldReferenced = oldIndexes.flat().filter((row) => {
          const rowCategory = current.level === 'category' ? row.documentId : current.level === 'product'
            ? row.category?.documentId : row.product?.category?.documentId;
          return rowCategory === relationDocumentId(current.category) && row.attributes && Object.hasOwn(row.attributes, current.key);
        });
        if (oldReferenced.length) errors.push({ ...issue('key', 'Cannot change a referenced definition identity.', 'ATTRIBUTE_DEFINITION_CONFLICT'),
          references: oldReferenced.map((row) => ({ uid: current.level === 'category' ? UIDS.category : current.level === 'product' ? UIDS.product : UIDS.variant,
            documentId: row.documentId, field: 'attributes', status: row.publishedAt ? 'published' as const : 'draft' as const })) });
      }
      const definitionErrors = validateDefinitionSave(typed, definitions, affected);
      const duplicate = definitions.find((definition) => definition.documentId !== typed.documentId && definition.categoryId === typed.categoryId &&
        definition.level === typed.level && definition.key === typed.key);
      const conflictField = !current || current.required !== candidate.required ? 'required'
        : current.valueType !== candidate.valueType ? 'valueType'
        : current.key !== candidate.key ? 'key'
        : current.level !== candidate.level ? 'level'
        : relationDocumentId(current.category) !== categoryId ? 'category' : 'allowedValues';
      errors.push(...definitionErrors.map((error) => {
        if (error.reason === 'ATTRIBUTE_DEFINITION_CONFLICT' && error.path === 'key' && duplicate && !error.references) {
          return { ...error, references: [{ uid: UIDS.definition, documentId: duplicate.documentId!, field: 'key' }] };
        }
        // A conflict on another document belongs on the edited definition's field.
        return error.references?.length ? { ...error, path: conflictField } : error;
      }));
    }
  } else if (uid === UIDS.product) {
    const parent = await relationCandidate(strapi, uid, 'category', data, current, UIDS.category);
    const brand = await relationCandidate(strapi, uid, 'brand', data, current, UIDS.brand, false);
    errors.push(...parent.errors);
    errors.push(...brand.errors);
    if (brand.target) {
      const brandDraft = await strapi.documents(UIDS.brand).findOne({ documentId: brand.target, status: 'draft' });
      const brandPublished = await strapi.documents(UIDS.brand).findOne({ documentId: brand.target, status: 'published' });
      if (!brandDraft?.documentId) errors.push(issue('brand', 'A retained logical Brand is required.', 'RELATIONSHIP_CONFLICT'));
      else {
        errors.push(...validateBrandAssignment({ documentId: brand.target, publishedAt: brandPublished?.publishedAt ?? null,
          unpublishBehavior: brandDraft.unpublishBehavior }));
      }
    }
    if (publish) {
      const storedBrandId = current?.brandDocumentId == null ? null : brandSnapshotForPublish(current.brandDocumentId);
      const relationBrandId = current?.brand == null ? null : productBrandDocumentId(current.brand);
      if (relationBrandId !== storedBrandId) errors.push(issue('brand', 'Saved Product Brand relation is inconsistent.', 'RELATIONSHIP_CONFLICT'));
    }
    const categoryId = parent.target;
    if (categoryId) {
      const definitions = await definitionsFor(strapi, categoryId);
      const versions = documentId && !clone ? await sequential(['draft', 'published'] as const, (version) =>
        strapi.documents(uid).findOne({ documentId, status: version, populate: { category: true } })) : [];
      const variants = documentId && !clone ? await completeVariants(strapi, documentId, categoryId, definitions) : [];
      if (documentId && !clone && current?.category?.documentId !== categoryId) {
        const descendants = (await sequential(['draft', 'published'] as const, (version) => logicalRows(strapi, UIDS.variant, version)))
          .flat().filter((variant) => variant.product?.documentId === documentId);
        for (const variant of descendants) {
          errors.push(...referencedErrors(validateAttributeMap(variant.attributes, definitions, categoryId, 'variant', Boolean(variant.publishedAt)), UIDS.variant, variant).map((error) => ({ ...error, path: 'category' })));
        }
      }
      const publishedCategory = publish ? await strapi.documents(UIDS.category).findOne({ documentId: categoryId, status: 'published' }) : undefined;
      if (publish && !publishedCategory) errors.push(issue('category', 'Publish the parent category before its product.', 'INCOMPLETE_PUBLICATION'));
      errors.push(...validateProduct({ ...candidate, variants }, versions.filter(Boolean).map((version: any) => ({
        documentId: version.documentId, published: Boolean(version.publishedAt), parentId: version.category?.documentId ?? current?.category?.documentId,
      })), definitions, categoryId, publish));
    } else errors.push(issue('category', 'A logical category is required.', 'RELATIONSHIP_CONFLICT'));
  } else {
    const parent = await relationCandidate(strapi, uid, 'product', data, current, UIDS.product);
    errors.push(...parent.errors);
    const parentId = parent.target;
    if (!parentId) errors.push(issue('product', 'A logical parent is required.', 'RELATIONSHIP_CONFLICT'));
    const parentDraft = parentId ? await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'draft', populate: { category: true } }) : undefined;
    const parentPublished = publish && parentId ? await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'published', populate: { category: true } }) : undefined;
    if (publish && !parentPublished?.category?.documentId) errors.push(issue('product', 'Publish the parent product and category before its variant.', 'INCOMPLETE_PUBLICATION'));
    if (!parentDraft?.category?.documentId) errors.push(issue('product', 'A retained logical product and category are required.', 'RELATIONSHIP_CONFLICT'));
    const categoryId = (parentDraft ?? parentPublished)?.category?.documentId;
    if (uid === UIDS.variant && documentId && parentId && !clone) {
      const published = await strapi.documents(UIDS.variant).findOne({ documentId, status: 'published', populate: { product: true } });
      if (published && (published.product?.documentId ?? current?.product?.documentId) !== parentId) errors.push(issue('product', 'Unpublish the variant before changing its logical product.', 'RELATIONSHIP_CONFLICT'));
    }
    if (uid === UIDS.variant && typeof candidate.sku === 'string') {
      const [drafts, published] = [await allRows(strapi, UIDS.variant, 'draft'), await allRows(strapi, UIDS.variant, 'published')];
      const owners = [...drafts, ...published].map((row) => ({ documentId: row.documentId, sku: row.sku })).filter((row) => typeof row.sku === 'string');
      const conflict = findSkuConflict({ documentId: clone ? '__new__' : documentId ?? '__new__', sku: candidate.sku }, owners);
      if (conflict) {
        const owner = [...drafts, ...published].find((row) => row.documentId === conflict.documentId);
        errors.push({ ...issue('sku', 'SKU belongs to another logical variant.', 'SKU_CONFLICT'),
          references: owner ? [{ uid: UIDS.variant, documentId: owner.documentId, field: 'sku', status: owner.publishedAt ? 'published' : 'draft' }] : undefined });
      }
    }
    if (uid === UIDS.variant) errors.push(...validateCommercial(candidate, publish));
    if (categoryId) {
      const definitions = await definitionsFor(strapi, categoryId);
      errors.push(...validateAttributeMap(candidate.attributes, definitions, categoryId, 'variant', publish));
      if (uid === UIDS.variant && parentId && errors.length === 0) {
        const oldParentId = clone ? undefined : relationDocumentId(current?.product);
        const replacement = { documentId: clone ? undefined : documentId, candidate: { ...candidate, product: { documentId: parentId, category: { documentId: categoryId } } }, replacePublished: publish };
        await validateRetainedVariantState(strapi, [oldParentId ?? '', parentId], replacement);
      }
    }
  }
  if (errors.length) throw await createHostValidationError(strapi.dirs.app.root, errors);
}

async function validateDelete(strapi: StrapiLike, uid: string, documentId: string, deletingIds: string[] = [documentId]): Promise<void> {
  if (uid === UIDS.category || uid === UIDS.product) {
    const childUid = uid === UIDS.category ? UIDS.product : UIDS.variant;
    const field = uid === UIDS.category ? 'category' : 'product';
    const dependents = await sequential(['draft', 'published'] as const, async (status) =>
      (await logicalRows(strapi, childUid, status)).filter((row) => row[field]?.documentId === documentId));
    const definitions = uid === UIDS.category ? await findAll(strapi, UIDS.definition, { filters: { category: { documentId } } }) : [];
    const children = uid === UIDS.category ? (await sequential(['draft', 'published'] as const,
      (status) => allRows(strapi, UIDS.category, status))).flat().filter((row) => row.documentId !== documentId && row.parentDocumentId === documentId) : [];
    const blockers = uid === UIDS.category ? validateCategoryDelete({ children: children.length,
      products: dependents.flat().length, definitions: definitions.length }) : [];
    if (dependents.flat().length || definitions.length || children.length) {
      const references: CatalogErrorItem['references'] = dependents.flat().map((row) => ({ uid: childUid, documentId: row.documentId, field, status: row.publishedAt ? 'published' as const : 'draft' as const }));
      references?.push(...children.map((row) => ({ uid: UIDS.category, documentId: row.documentId, field: 'parentDocumentId', status: row.publishedAt ? 'published' as const : 'draft' as const })));
      references?.push(...definitions.map((row) => ({ uid: UIDS.definition, documentId: row.documentId, field: 'category' })));
      throw await createHostValidationError(strapi.dirs.app.root, [{ ...(blockers[0] ?? issue('documentId', 'Referenced catalog records cannot be deleted.', 'RELATIONSHIP_CONFLICT')), references }]);
    }
  }
  if (uid === UIDS.definition) {
    const definition = await strapi.documents(UIDS.definition).findOne({ documentId, populate: { category: true } });
    if (!definition) return;
    const graphs = [
        await allRows(strapi, UIDS.category, 'draft'), await allRows(strapi, UIDS.category, 'published'),
        await logicalRows(strapi, UIDS.product, 'draft'), await logicalRows(strapi, UIDS.product, 'published'),
        await logicalRows(strapi, UIDS.variant, 'draft'), await logicalRows(strapi, UIDS.variant, 'published'),
      ];
    const selected = definition.level === 'category' ? [graphs[0], graphs[1]] : definition.level === 'product'
      ? [graphs[2], graphs[3]] : [graphs[4], graphs[5]];
    const maps = selected.flat().filter((row) => (definition.level === 'category' ? row.documentId : definition.level === 'product'
      ? row.category?.documentId : row.product?.category?.documentId) === definition.category?.documentId)
      .map((row) => ({ documentId: row.documentId, attributes: row.attributes, uid: definition.level === 'category' ? UIDS.category : definition.level === 'product' ? UIDS.product : UIDS.variant,
        status: row.publishedAt ? 'published' as const : 'draft' as const }));
    const errors = validateDefinitionDelete({ categoryId: definition.category?.documentId, key: definition.key,
      level: definition.level, valueType: definition.valueType, required: definition.required }, maps);
    if (errors.length) throw await createHostValidationError(strapi.dirs.app.root, errors.map((error) => ({ ...error,
      references: maps.filter((row) => row.attributes && typeof row.attributes === 'object' && Object.hasOwn(row.attributes, definition.key))
        .map((row) => ({ uid: row.uid!, documentId: row.documentId, field: 'attributes', status: row.status })) })));
  }
  if (uid === UIDS.variant) {
    const selected = (await sequential(['draft', 'published'] as const, (status) => logicalRows(strapi, UIDS.variant, status)))
      .flat().filter((row) => deletingIds.includes(row.documentId));
    const productIds = [...new Set(selected.map((row: any) => row.product?.documentId).filter(Boolean))] as string[];
    await validateRetainedVariantState(strapi, productIds, undefined, deletingIds);
  }
}

async function validateDiscard(strapi: StrapiLike, uid: string, documentId: string): Promise<void> {
  const published = await strapi.documents(uid).findOne({ documentId, status: 'published', populate: populateFor(uid) });
  const draft = await strapi.documents(uid).findOne({ documentId, status: 'draft', populate: populateFor(uid) });
  if (!published) {
    if (uid === UIDS.variant && draft?.product?.documentId) {
      await validateRetainedVariantState(strapi, [draft.product.documentId], undefined, [documentId]);
    }
    return;
  }
  if (uid === UIDS.product || uid === UIDS.variant) {
    const field = uid === UIDS.product ? 'category' : 'product';
    const parent = relationDocumentId(published[field]) ?? relationDocumentId(draft?.[field]);
    if (!parent) throw await createHostValidationError(strapi.dirs.app.root, [issue(field, 'Discard would lose the retained logical parent.', 'RELATIONSHIP_CONFLICT')]);
    if (!published[field]?.documentId && draft?.[field]?.documentId) {
      throw await createHostValidationError(strapi.dirs.app.root, [issue(field, 'Discard cannot remove the only retained parent anchor.', 'RELATIONSHIP_CONFLICT')]);
    }
  }
  if (uid === UIDS.variant) {
    const productId = relationDocumentId(published.product) ?? relationDocumentId(draft?.product);
    const product = productId ? await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } }) : undefined;
    if (product?.category?.documentId) {
      const definitions = await definitionsFor(strapi, product.category.documentId);
      const errors = validateVariant(published, [], definitions, product.category.documentId, true);
      if (errors.length) throw await createHostValidationError(strapi.dirs.app.root, errors);
      await validateRetainedVariantState(strapi, [productId!], {
        documentId,
        candidate: { ...published, product: { documentId: productId, category: product.category } },
        replacePublished: false,
      });
    }
  }
}

async function validatePostcondition(strapi: StrapiLike, uid: string, action: string, documentId: string): Promise<void> {
  if (action === 'delete') {
    const remaining = await strapi.documents(uid).findOne({ documentId });
    const remainingPublished = uid === UIDS.product
      ? await strapi.documents(uid).findOne({ documentId, status: 'published' }) : undefined;
    if (remaining || remainingPublished) throw await createHostValidationError(strapi.dirs.app.root, [{ ...issue('documentId', 'Delete postcondition failed; document still exists.', 'RELATIONSHIP_CONFLICT'),
      references: [{ uid, documentId, field: 'documentId' }] }]);
    return;
  }
  if (action === 'unpublish') {
    const stillPublished = await strapi.documents(uid).findOne({ documentId, status: 'published' });
    if (stillPublished) throw await createHostValidationError(strapi.dirs.app.root, [{ ...issue('status', 'Unpublish postcondition failed.', 'RELATIONSHIP_CONFLICT'),
      references: [{ uid, documentId, field: 'status', status: 'published' }] }]);
  }
  const status = action === 'publish' ? 'published' : 'draft';
  const saved = await strapi.documents(uid).findOne({ documentId, ...(uid === UIDS.definition ? {} : { status }),
    populate: populateFor(uid) });
  if (!saved) throw await createHostValidationError(strapi.dirs.app.root, [{ ...issue('documentId', 'Native operation did not preserve the expected document snapshot.', 'RELATIONSHIP_CONFLICT'),
    references: [{ uid, documentId, field: 'documentId', ...(status === 'published' ? { status: 'published' as const } : { status: 'draft' as const }) }] }]);
  if (['create', 'update', 'clone', 'publish', 'discardDraft'].includes(action) &&
    [UIDS.category, UIDS.product, UIDS.variant].some((owner) => owner === uid)) {
    const errors = await validateMediaAssociationCandidate(strapi, uid, saved.media, undefined, false, true);
    if (errors.length) throw await createHostValidationError(strapi.dirs.app.root, errors);
  }
  const parent = uid === UIDS.product ? saved.category : uid === UIDS.variant ? saved.product : uid === UIDS.definition ? saved.category : undefined;
  if ((uid === UIDS.product || uid === UIDS.variant || uid === UIDS.definition) && !parent?.documentId) {
    throw await createHostValidationError(strapi.dirs.app.root, [issue(uid === UIDS.product ? 'category' : uid === UIDS.variant ? 'product' : 'category', 'Native operation lost its required logical parent.', 'RELATIONSHIP_CONFLICT')]);
  }
}

type CatalogGraph = {
  brands: any[]; publishedBrands: any[];
  categories: any[]; publishedCategories: any[];
  collections: any[]; publishedCollections: any[];
  products: any[]; publishedProducts: any[];
  variants: any[]; publishedVariants: any[];
  definitions: any[];
};

async function readGraph(strapi: StrapiLike): Promise<CatalogGraph> {
  return {
    brands: await allRows(strapi, UIDS.brand, 'draft'),
    publishedBrands: await allRows(strapi, UIDS.brand, 'published'),
    categories: await allRows(strapi, UIDS.category, 'draft'),
    publishedCategories: await allRows(strapi, UIDS.category, 'published'),
    collections: await allRows(strapi, UIDS.collection, 'draft'),
    publishedCollections: await allRows(strapi, UIDS.collection, 'published'),
    products: await allRows(strapi, UIDS.product, 'draft', { category: true, brand: true }),
    publishedProducts: await allRows(strapi, UIDS.product, 'published', { category: true, brand: true }),
    variants: await allRows(strapi, UIDS.variant, 'draft', { product: true }),
    publishedVariants: await allRows(strapi, UIDS.variant, 'published', { product: true }),
    definitions: await allRows(strapi, UIDS.definition, undefined, { category: true }),
  };
}

function anchorMap(graph: CatalogGraph): Map<string, string | undefined> {
  const anchors = new Map<string, string | undefined>();
  for (const [uid, rows, field] of [
    [UIDS.brand, graph.brands, ''],
    [UIDS.category, graph.categories, ''],
    [UIDS.collection, graph.collections, ''],
    [UIDS.product, graph.products, 'category'],
    [UIDS.variant, graph.variants, 'product'],
    [UIDS.definition, graph.definitions, 'category'],
  ] as const) {
    for (const row of rows) anchors.set(`${uid}:${row.documentId}`, field ? relationDocumentId(row[field]) : undefined);
  }
  for (const row of graph.products) anchors.set(`${UIDS.product}:${row.documentId}:brand:draft`, row.brandDocumentId ?? relationDocumentId(row.brand));
  for (const row of graph.publishedProducts) anchors.set(`${UIDS.product}:${row.documentId}:brand:published`, row.brandDocumentId ?? relationDocumentId(row.brand));
  return anchors;
}

function graphReference(graph: CatalogGraph, key: string): CatalogErrorItem['references'] {
  const uid = Object.values(UIDS).find((candidate) => key.startsWith(`${candidate}:`));
  if (!uid) return undefined;
  const suffix = uid === UIDS.product ? key.match(/:brand:(draft|published)$/)?.[1] : undefined;
  const documentId = key.slice(uid.length + 1).replace(/:brand:(?:draft|published)$/, '');
  const rows = uid === UIDS.category ? [...graph.categories, ...graph.publishedCategories]
    : uid === UIDS.brand ? [...graph.brands, ...graph.publishedBrands]
    : uid === UIDS.collection ? [...graph.collections, ...graph.publishedCollections]
    : uid === UIDS.product ? [...graph.products, ...graph.publishedProducts]
      : uid === UIDS.variant ? [...graph.variants, ...graph.publishedVariants] : graph.definitions;
  const row = rows.find((item) => item.documentId === documentId);
  if (!row) return undefined;
  const field = suffix ? 'brand' : uid === UIDS.product ? 'category' : uid === UIDS.variant ? 'product' : uid === UIDS.definition ? 'category' : 'documentId';
  const status = suffix === 'published' || (!suffix && row.publishedAt) ? 'published' as const : 'draft' as const;
  return [{ uid, documentId, field, status }];
}

async function validateGraphAfter(strapi: StrapiLike, before: CatalogGraph, after: CatalogGraph, uid: string, action: string,
  ids: string[], allowBrandDetach = false): Promise<void> {
  const errors: CatalogErrorItem[] = [];
  const previous = anchorMap(before);
  const current = anchorMap(after);
  const allowed = new Set(ids.map((id) => `${uid}:${id}`));
  const targetProductBrandStatus = (key: string): 'draft' | 'published' | undefined => {
    if (uid !== UIDS.product) return undefined;
    for (const id of ids) {
      if (key === `${UIDS.product}:${id}:brand:draft`) return 'draft';
      if (key === `${UIDS.product}:${id}:brand:published`) return 'published';
    }
    return undefined;
  };
  const allowsProductBrandWrite = (key: string): boolean => {
    const status = targetProductBrandStatus(key);
    return status === 'draft' ? ['create', 'update', 'clone', 'discardDraft'].includes(action)
      : status === 'published' && action === 'publish';
  };
  for (const [key, parent] of previous) {
    if (action.startsWith('delete') && allowed.has(key)) continue;
    const status = targetProductBrandStatus(key);
    if (!current.has(key) && status && (action === 'delete' || (action === 'unpublish' && status === 'published'))) continue;
    const allowedProductWrite = allowsProductBrandWrite(key);
    const allowedBrandDetach = Boolean(allowBrandDetach && uid === UIDS.brand && key.startsWith(`${UIDS.product}:`) &&
      /:brand:(?:draft|published)$/.test(key) && parent === ids[0] && !current.get(key));
    if (!current.has(key) || (current.get(key) !== parent && !(action === 'update' && allowed.has(key)) && !allowedProductWrite && !allowedBrandDetach)) {
      errors.push({ ...issue('attributes', 'Native operation changed or removed an unrelated retained logical association.', 'RELATIONSHIP_CONFLICT'),
        references: graphReference(after, key) ?? graphReference(before, key) });
    }
  }
  for (const key of current.keys()) {
    const allowedProductWrite = allowsProductBrandWrite(key);
    if (!previous.has(key) && !((action === 'create' || action === 'clone') && allowed.has(key)) && !allowedProductWrite) {
      errors.push({ ...issue('documentId', 'Native operation created an unexpected logical document.', 'RELATIONSHIP_CONFLICT'),
        references: graphReference(after, key) });
    }
  }

  const brandDraftIds = new Set(after.brands.map((row) => row.documentId));
  const publishedBrandIds = new Set(after.publishedBrands.map((row) => row.documentId));
  for (const [published, rows] of [[false, after.products], [true, after.publishedProducts]] as const) {
    for (const row of rows) {
      const snapshot = row.brandDocumentId == null ? null : row.brandDocumentId;
      const relation = relationDocumentId(row.brand) ?? null;
      const reference = { uid: UIDS.product, documentId: row.documentId, field: 'brand', status: published ? 'published' as const : 'draft' as const };
      if (snapshot !== null && (typeof snapshot !== 'string' || !snapshot || !brandDraftIds.has(snapshot))) {
        errors.push({ ...issue('brand', 'Product Brand snapshot has no retained logical Brand.', 'RELATIONSHIP_CONFLICT'), references: [reference] });
      } else if (relation && snapshot !== relation) {
        errors.push({ ...issue('brand', 'Native Product Brand relation and logical snapshot disagree.', 'RELATIONSHIP_CONFLICT'), references: [reference] });
      } else if (!published && Boolean(snapshot) !== Boolean(relation)) {
        errors.push({ ...issue('brand', 'Draft Product Brand relation and logical snapshot disagree.', 'RELATIONSHIP_CONFLICT'), references: [reference] });
      } else if (published && relation && !publishedBrandIds.has(relation)) {
        errors.push({ ...issue('brand', 'Published Product points to a non-published Brand relation.', 'RELATIONSHIP_CONFLICT'), references: [reference] });
      }
    }
  }

  // A Category's public placement is changed only by its explicit native lifecycle action.
  const allowedPublishedChange = uid === UIDS.category && ['publish', 'unpublish', 'delete'].includes(action) ? new Set(ids) : new Set<string>();
  const placement = (row: any) => JSON.stringify([row.parentDocumentId ?? null, row.sortOrder ?? 0]);
  const oldPublished = new Map(before.publishedCategories.map((row) => [row.documentId, placement(row)]));
  const newPublished = new Map(after.publishedCategories.map((row) => [row.documentId, placement(row)]));
  for (const id of new Set([...oldPublished.keys(), ...newPublished.keys()])) {
    if (!allowedPublishedChange.has(id) && oldPublished.get(id) !== newPublished.get(id)) {
      errors.push(issue('parentDocumentId', 'Native operation changed unrelated published placement.', 'RELATIONSHIP_CONFLICT'));
    }
  }
  if (uid === UIDS.category && ['publish', 'discardDraft'].includes(action)) {
    for (const id of ids) {
      const expected = (action === 'publish' ? before.categories : before.publishedCategories).find((row) => row.documentId === id);
      const saved = (action === 'publish' ? after.publishedCategories : after.categories).find((row) => row.documentId === id);
      if (!expected || !saved || placement(expected) !== placement(saved)) {
        errors.push(issue('parentDocumentId', 'Native lifecycle did not preserve the expected category placement.', 'RELATIONSHIP_CONFLICT'));
      }
    }
  }

  const byId = (rows: any[]) => new Map<string, any>(rows.map((row) => [row.documentId, row]));
  const categories = byId(after.categories);
  const publishedCategories = byId(after.publishedCategories);
  const collections = byId(after.collections);
  const products = byId(after.products);
  const publishedProducts = byId(after.publishedProducts);
  const variants = byId(after.variants);
  const definitions: AttributeDefinition[] = [];
  for (const row of after.definitions) {
    const categoryId = relationDocumentId(row.category);
    const draft = categoryId ? categories.get(categoryId) : undefined;
    if (!draft) {
      errors.push({ ...issue('category', 'Attribute definition lost its logical category draft.', 'RELATIONSHIP_CONFLICT'),
        references: [{ uid: UIDS.definition, documentId: row.documentId, field: 'category' }] });
      continue;
    }
    // A non-D&P definition may have both physical targets. A populated
    // many-to-one value alone cannot prove absence of the draft join.
    if (row.category?.id !== draft.id) {
      const anchor = await strapi.db.query(UIDS.definition).findOne({
        where: { id: row.id, category: { id: draft.id } }, select: ['id'],
      });
      if (!anchor) errors.push({ ...issue('category', 'Attribute definition lost its category draft anchor.', 'RELATIONSHIP_CONFLICT'),
        references: [{ uid: UIDS.definition, documentId: row.documentId, field: 'category' }] });
    }
    definitions.push({ documentId: row.documentId, categoryId: categoryId!, key: row.key,
      level: row.level, valueType: row.valueType, required: row.required, displayName: row.displayName, allowedValues: row.allowedValues });
  }
  const draftName = (row: any) => row.name === null ? { ...row, name: undefined } : row;
  const hierarchySnapshot = (row: any) => ({ documentId: row.documentId, parentDocumentId: row.parentDocumentId ?? null,
    sortOrder: row.sortOrder, publishedAt: row.publishedAt ?? null });
  for (const row of after.categories) {
    errors.push(...referencedErrors(validateCategory(draftName(row), definitions, row.documentId, false), UIDS.category, row));
    errors.push(...referencedErrors(validateCategoryHierarchy(after.categories.map(hierarchySnapshot), hierarchySnapshot(row)), UIDS.category, row, 'parentDocumentId'));
  }
  for (const row of after.publishedCategories) {
    if (!categories.has(row.documentId)) errors.push({ ...issue('documentId', 'Published category lost its draft.', 'RELATIONSHIP_CONFLICT'),
      references: [{ uid: UIDS.category, documentId: row.documentId, field: 'documentId', status: 'published' }] });
    errors.push(...referencedErrors(validateCategory(row, definitions, row.documentId, true), UIDS.category, row));
    errors.push(...referencedErrors(validateCategoryHierarchy(after.publishedCategories.map(hierarchySnapshot),
      hierarchySnapshot(row), { knownLogicalIds: new Set(categories.keys()) }), UIDS.category, row, 'parentDocumentId'));
  }
  for (const row of after.publishedCollections) {
    if (!collections.has(row.documentId)) errors.push({ ...issue('documentId', 'Published collection lost its draft.', 'RELATIONSHIP_CONFLICT'),
      references: [{ uid: UIDS.collection, documentId: row.documentId, field: 'documentId', status: 'published' }] });
    if (!validateCollectionName(row.name)) errors.push({ ...issue('name', 'Published collection name must not be blank.', 'RELATIONSHIP_CONFLICT'),
      references: [{ uid: UIDS.collection, documentId: row.documentId, field: 'name', status: 'published' }] });
  }
  const completeByProduct = new Map<string, { documentId: string; complete: boolean }[]>();
  const skuOwners = new Map<string, string>();
  for (const [published, rows] of [[false, after.variants], [true, after.publishedVariants]] as const) {
    for (const row of rows) {
      const draft = variants.get(row.documentId);
      const parentId = relationDocumentId(draft?.product);
      const product = parentId ? products.get(parentId) : undefined;
      const categoryId = relationDocumentId(product?.category);
      if (!draft || !product || !categoryId) {
        errors.push({ ...issue('product', 'Variant lost its retained logical product or category.', 'RELATIONSHIP_CONFLICT'),
          references: [{ uid: UIDS.variant, documentId: row.documentId, field: 'product', status: published ? 'published' : 'draft' }] });
        continue;
      }
      const expectedParent = published ? publishedProducts.get(parentId!) : product;
      if (expectedParent ? row.product?.id !== expectedParent.id || row.product?.documentId !== parentId : Boolean(row.product)) {
        errors.push({ ...issue('product', 'Native variant relation does not match its retained parent snapshot.', 'RELATIONSHIP_CONFLICT'),
          references: [{ uid: UIDS.variant, documentId: row.documentId, field: 'product', status: published ? 'published' : 'draft' }] });
      }
      errors.push(...referencedErrors(validateVariant(row, [], definitions, categoryId, published), UIDS.variant, row));
      if (typeof row.sku === 'string') {
        const owner = skuOwners.get(row.sku);
        if (owner && owner !== row.documentId) {
          const ownerRow = [...after.variants, ...after.publishedVariants].find((item) => item.documentId === owner);
          errors.push({ ...issue('sku', 'SKU belongs to another logical variant.', 'SKU_CONFLICT'),
            references: ownerRow ? [{ uid: UIDS.variant, documentId: ownerRow.documentId, field: 'sku', status: ownerRow.publishedAt ? 'published' as const : 'draft' as const }] : undefined });
        }
        skuOwners.set(row.sku, row.documentId);
      }
      if (validateVariant(row, [], definitions, categoryId, true).length === 0) {
        const complete = completeByProduct.get(parentId!) ?? [];
        complete.push({ documentId: row.documentId, complete: true });
        completeByProduct.set(parentId!, complete);
      }
    }
  }
  for (const [published, rows] of [[false, after.products], [true, after.publishedProducts]] as const) {
    for (const row of rows) {
      const draft = products.get(row.documentId);
      const categoryId = relationDocumentId(draft?.category);
      if (!draft || !categoryId || !categories.has(categoryId)) {
        errors.push({ ...issue('category', 'Product lost its retained logical category.', 'RELATIONSHIP_CONFLICT'),
          references: [{ uid: UIDS.product, documentId: row.documentId, field: 'category', status: published ? 'published' : 'draft' }] });
        continue;
      }
      const expectedParent = published ? publishedCategories.get(categoryId) : categories.get(categoryId);
      if (expectedParent ? row.category?.id !== expectedParent.id || row.category?.documentId !== categoryId : Boolean(row.category)) {
        errors.push({ ...issue('category', 'Native product relation does not match its retained parent snapshot.', 'RELATIONSHIP_CONFLICT'),
          references: [{ uid: UIDS.product, documentId: row.documentId, field: 'category', status: published ? 'published' : 'draft' }] });
      }
      errors.push(...referencedErrors(validateProduct({ ...(published ? row : draftName(row)), variants: completeByProduct.get(row.documentId) ?? [] },
        [], definitions, categoryId, published), UIDS.product, row));
    }
  }
  if (errors.length) throw await createHostValidationError(strapi.dirs.app.root, errors);
}

export function registerCatalogMutationBoundary(strapi: StrapiLike): void {
  const appRoot = strapi.dirs?.app?.root;
  if (typeof appRoot === 'string') registerValidationContext(appRoot, strapi);
  const guarded = new Set(Object.values(UIDS));
  strapi.documents.use(async (context: any, next: () => Promise<any>) => {
    if (!guarded.has(context.uid) || !mutatingActions.has(context.action)) return next();
    return withCatalogTransaction(strapi, 'exclusive', async () => {
      // Pinned Content Manager bulk actions call native per-document methods
      // sequentially in one outer transaction. Document Service has no many
      // lifecycle methods; each actual invocation uses this same boundary.
      const ids = typeof context.params.documentId === 'string' ? [context.params.documentId] : [];
      if (context.action === 'update' && context.params.status === 'published') {
        throw await createHostValidationError(strapi.dirs.app.root, [issue('status', 'Use the authorized native Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED')]);
      }
      if (context.action === 'create' && context.params.status === 'published') {
        throw await createHostValidationError(strapi.dirs.app.root, [issue('status', 'Create drafts first, then use an authorized Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED')]);
      }
      if (context.action === 'create' || context.action === 'update') {
        context.params.data ??= {};
        await guardSlugOperation(strapi, () => prepareCatalogSlugInput(strapi, context.uid, context.params.documentId, context.params.data));
        await validateRecord(strapi, context.uid, context.params.documentId, context.params.data, context.params.status);
      }
      if (context.action === 'clone') {
        context.params.data ??= {};
        await guardSlugOperation(strapi, () => prepareCatalogSlugInput(strapi, context.uid, context.params.documentId, context.params.data, true));
        await validateRecord(strapi, context.uid, context.params.documentId, context.params.data, 'draft', true);
      }
      if (context.action === 'publish') {
        for (const documentId of ids) {
          await validateRecord(strapi, context.uid, documentId, {}, 'published');
          const entityType = slugEntityType(context.uid);
          if (entityType) {
            const draft = await strapi.documents(context.uid).findOne({ documentId, status: 'draft', fields: ['slug'] });
            if (!isValidCatalogSlug(draft?.slug)) {
              throw await createHostValidationError(strapi.dirs.app.root, [issue('slug', 'A valid catalog slug is required for publication.', 'INCOMPLETE_PUBLICATION')]);
            }
            await guardSlugOperation(strapi, () => assertCatalogSlugAvailable(strapi, entityType, draft.slug, documentId));
          }
        }
      }
      if (context.action === 'delete') {
        for (const documentId of ids) await validateDelete(strapi, context.uid, documentId, ids);
      }
      if (context.action === 'discardDraft') await validateDiscard(strapi, context.uid, context.params.documentId);

      let brandLifecycle: CapturedBrandLifecycle | undefined;
      if (context.uid === UIDS.brand && context.action === 'delete') {
        brandLifecycle = await captureBrandLifecycle(strapi, context.params.documentId, 'delete');
      } else if (context.uid === UIDS.brand && context.action === 'unpublish') {
        const draft = await savedBrandDraft(strapi, context.params.documentId);
        const behavior = draft?.unpublishBehavior;
        if (!isBrandMode(behavior)) throw await createHostValidationError(strapi.dirs.app.root, [issue('unpublishBehavior', 'Brand unpublish behavior is invalid.', 'RELATIONSHIP_CONFLICT')]);
        brandLifecycle = await captureBrandLifecycle(strapi, context.params.documentId, 'unpublish', behavior);
      } else if (context.uid === UIDS.brand && context.action === 'update') {
        const id = context.params.documentId;
        const draft = await savedBrandDraft(strapi, id);
        const published = await strapi.documents(UIDS.brand).findOne({ documentId: id, status: 'published' });
        const mode = context.params.data?.unpublishBehavior ?? draft?.unpublishBehavior;
        if (!published && mode === 'detach-products') brandLifecycle = await captureBrandLifecycle(strapi, id, 'detach-mode', mode);
      }

      const publishMembership = context.uid === UIDS.product && context.action === 'publish'
        ? validateMembershipSnapshot((await strapi.documents(UIDS.product).findOne({ documentId: ids[0], status: 'draft' }))?.collectionMembershipIds)
        : undefined;
      const publishBrandSnapshot = context.uid === UIDS.product && context.action === 'publish'
        ? brandSnapshotForPublish((await strapi.documents(UIDS.product).findOne({ documentId: ids[0], status: 'draft' }))?.brandDocumentId)
        : undefined;
      const discardBrandSnapshot = context.uid === UIDS.product && context.action === 'discardDraft'
        ? await strapi.documents(UIDS.product).findOne({ documentId: context.params.documentId, status: 'published' })
        : undefined;
      const deleteMembership = context.uid === UIDS.collection && context.action === 'delete'
        ? await Promise.all(['draft', 'published'].map(async (status) => (await allRows(strapi, UIDS.product, status as 'draft' | 'published'))
          .filter((row) => validateMembershipSnapshot(row.collectionMembershipIds).includes(context.params.documentId))))
        : undefined;
      const discardMembership = context.uid === UIDS.product && context.action === 'discardDraft'
        ? validateMembershipSnapshot((await strapi.documents(UIDS.product).findOne({ documentId: context.params.documentId, status: 'published' }))?.collectionMembershipIds)
        : undefined;
      if (context.uid === UIDS.product && context.action === 'update') {
        delete context.params.data?.collectionMembershipIds;
        delete context.params.data?.brandDocumentId;
      }

      const previousPublishedSlugs = context.action === 'publish' && slugEntityType(context.uid)
        ? await sequential(ids, async (documentId: string) => {
            const previous = await strapi.documents(context.uid).findOne({ documentId, status: 'published', fields: ['slug'] });
            return { documentId, slug: previous?.slug };
          })
        : [];

      const before = await readGraph(strapi);
      const result = await next();
      const resultId = result?.documentId;
      if (context.action === 'publish' && slugEntityType(context.uid)) {
        const entityType = slugEntityType(context.uid)!;
        for (const documentId of ids) {
          const published = await strapi.documents(context.uid).findOne({ documentId, status: 'published', fields: ['slug'] });
          for (const slug of [previousPublishedSlugs.find((item: any) => item.documentId === documentId)?.slug, published?.slug]) {
            if (typeof slug === 'string' && slug) {
              await guardSlugOperation(strapi, () => reserveCatalogSlug(strapi, entityType, slug, documentId));
            }
          }
        }
      }
      if (context.uid === UIDS.product && ['create', 'update', 'clone'].includes(context.action)) {
        const membershipId = resultId ?? context.params.documentId;
        if (typeof membershipId !== 'string') throw await createHostValidationError(strapi.dirs.app.root, [issue('collections', 'Native Product write did not return a logical identity.', 'RELATIONSHIP_CONFLICT')]);
        await stampDraftMembership(strapi, membershipId);
        await stampDraftBrand(strapi, membershipId);
      }
      if (brandLifecycle) await applyBrandLifecycle(strapi, brandLifecycle);
      if (deleteMembership && context.uid === UIDS.collection) {
        await removeDeletedCollectionMembership(strapi, deleteMembership, context.params.documentId);
      }
      if (discardMembership && context.uid === UIDS.product) {
        await restoreDraftMembership(strapi, context.params.documentId, discardMembership);
      }
      if (discardBrandSnapshot && context.uid === UIDS.product) {
        await restoreDraftBrand(strapi, context.params.documentId, discardBrandSnapshot.brandDocumentId);
      }
      if (publishMembership && context.uid === UIDS.product) {
        const published = await strapi.documents(UIDS.product).findOne({ documentId: ids[0], status: 'published' });
        if (JSON.stringify(validateMembershipSnapshot(published?.collectionMembershipIds)) !== JSON.stringify(publishMembership)) {
          throw await createHostValidationError(strapi.dirs.app.root, [issue('collections', 'Product publication did not preserve the saved collection selection.', 'RELATIONSHIP_CONFLICT')]);
        }
      }
      if (publishBrandSnapshot !== undefined && context.uid === UIDS.product) {
        const published = await strapi.documents(UIDS.product).findOne({ documentId: ids[0], status: 'published' });
        if ((published?.brandDocumentId ?? null) !== publishBrandSnapshot) {
          throw await createHostValidationError(strapi.dirs.app.root, [issue('brand', 'Product publication did not preserve the saved Brand association.', 'RELATIONSHIP_CONFLICT')]);
        }
      }
      if (context.action === 'clone' && resultId) {
        await guardSlugOperation(strapi, () => prepareCatalogSlugInput(strapi, context.uid, resultId, {}));
        await validateRecord(strapi, context.uid, resultId, {}, 'draft');
      }
      const postIds = [resultId ?? context.params.documentId].filter((id): id is string => typeof id === 'string');
      if (context.action === 'create' || context.action === 'update' || context.action === 'publish' || context.action === 'unpublish' ||
        context.action === 'discardDraft' || context.action === 'clone' || context.action === 'delete') {
        for (const documentId of postIds) await validatePostcondition(strapi, context.uid, context.action, documentId);
      }
      const after = await readGraph(strapi);
      if (context.uid === UIDS.category && ['create', 'update', 'clone'].includes(context.action)) {
        for (const id of postIds) {
          const saved = after.categories.find((row) => row.documentId === id);
          const source = before.categories.find((row) => row.documentId === context.params.documentId);
          const data = context.params.data ?? {};
          const expectedParent = Object.hasOwn(data, 'parentDocumentId') ? data.parentDocumentId ?? null : source?.parentDocumentId ?? null;
          const expectedRank = Object.hasOwn(data, 'sortOrder') ? data.sortOrder ?? 0 : source?.sortOrder ?? 0;
          if (!saved || (saved.parentDocumentId ?? null) !== expectedParent || (saved.sortOrder ?? 0) !== expectedRank) {
            throw await createHostValidationError(strapi.dirs.app.root, [issue('parentDocumentId', 'Native operation did not save the requested category placement.', 'RELATIONSHIP_CONFLICT')]);
          }
        }
      }
      await validateGraphAfter(strapi, before, after, context.uid, context.action, postIds,
        Boolean(brandLifecycle && ['delete', 'detach-mode'].includes(brandLifecycle.action) || brandLifecycle?.action === 'unpublish' && brandLifecycle.behavior === 'detach-products'));
      if ((context.action === 'publish') && context.uid === UIDS.variant) {
        for (const documentId of postIds) {
          const variant = await strapi.documents(UIDS.variant).findOne({ documentId, status: 'published', populate: { product: { populate: { category: true } } } });
          const productId = relationDocumentId(variant?.product);
          const product = productId ? await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } }) : undefined;
          if (!product?.category?.documentId) throw await createHostValidationError(strapi.dirs.app.root, [issue('product', 'A published variant must retain its published product and category chain.', 'INCOMPLETE_PUBLICATION')]);
        }
      }
      return result;
    });
  });
}
