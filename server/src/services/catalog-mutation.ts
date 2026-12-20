import { UIDS } from '../uids';
import { createNativeValidationError, issue, type CatalogErrorItem } from './errors';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { findSkuConflict, validateRelationCandidate } from './catalog-integrity';
import { validateDefinitionSave, validateDefinitionDelete } from './attribute-definition-service';
import { validateCategory } from './category-service';
import { validateProduct } from './product-service';
import { validateVariant } from './variant-service';
import { withCatalogTransaction } from './catalog-transaction';

type StrapiLike = {
  documents: ((uid: string) => any) & { use: (middleware: (context: any, next: () => Promise<any>) => Promise<any>) => void };
  db: any;
  contentTypes: Record<string, any>;
};

const mutatingActions = new Set([
  'create', 'update', 'delete', 'publish', 'unpublish', 'discardDraft', 'clone',
  'deleteMany', 'publishMany', 'unpublishMany',
]);
const inverseFields: Record<string, string[]> = {
  [UIDS.category]: ['products'],
  [UIDS.product]: ['variants'],
};
const PAGE_SIZE = 100;

function uniqueIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))] : [];
}

async function findAll(strapi: StrapiLike, uid: string, params: Record<string, unknown> = {}): Promise<any[]> {
  const rows: any[] = [];
  for (let pageNumber = 1; ; pageNumber += 1) {
    const page = await strapi.documents(uid).findMany({ ...params, page: pageNumber, pageSize: PAGE_SIZE });
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

async function allRows(strapi: StrapiLike, uid: string, status?: 'draft' | 'published', populate?: unknown): Promise<any[]> {
  return findAll(strapi, uid, { ...(status ? { status } : {}), ...(populate ? { populate } : {}) });
}

async function definitionsFor(strapi: StrapiLike, categoryId: string): Promise<AttributeDefinition[]> {
  const rows = await findAll(strapi, UIDS.definition, { filters: { category: { documentId: categoryId } }, populate: { category: true } });
  return rows.map((row: any) => ({ documentId: row.documentId, categoryId, key: row.key, level: row.level, valueType: row.valueType, required: row.required }));
}

async function definitionRows(strapi: StrapiLike): Promise<AttributeDefinition[]> {
  const rows = await allRows(strapi, UIDS.definition, undefined, { category: true });
  return rows.map((row) => ({ documentId: row.documentId, categoryId: row.category?.documentId, key: row.key,
    level: row.level, valueType: row.valueType, required: row.required }));
}

async function resolveTarget(strapi: StrapiLike, parentUid: string, target: any): Promise<string | undefined> {
  if (typeof target === 'string') {
    const draft = await strapi.documents(parentUid).findOne({ documentId: target, status: 'draft' });
    if (draft) return draft.documentId;
    const published = await strapi.documents(parentUid).findOne({ documentId: target, status: 'published' });
    if (published) return published.documentId;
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
    if (draft) return draft.documentId;
    const published = await strapi.documents(parentUid).findOne({ documentId: target.documentId, status: 'published' });
    return published?.documentId;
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
    if (Array.isArray(value)) return Promise.all(value.map(async (target) => ({ documentId: await resolveTarget(strapi, parentUid, target) })));
    const result = { ...value };
    for (const key of ['connect', 'disconnect', 'set']) {
      if (value[key] !== undefined) {
        const targets = Array.isArray(value[key]) ? value[key] : [value[key]];
        result[key] = await Promise.all(targets.map(async (target: any) => ({ documentId: await resolveTarget(strapi, parentUid, target) })));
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

async function unchangedInverseEcho(strapi: StrapiLike, uid: string, value: any, current: any): Promise<boolean> {
  const currentIds = [...new Set((current ?? []).map((item: any) => item.documentId).filter(Boolean))].sort();
  const targetIds = async (value: any): Promise<string[] | undefined> => {
    const items = value == null ? [] : Array.isArray(value) ? value : [value];
    const ids = await Promise.all(items.map((item) => resolveTarget(strapi, uid, item)));
    return ids.some((id) => !id) ? undefined : [...new Set(ids as string[])].sort();
  };
  if (Array.isArray(value)) return JSON.stringify(await targetIds(value)) === JSON.stringify(currentIds);
  if (!value || typeof value !== 'object') return false;
  if (value.set !== undefined) return JSON.stringify(await targetIds(value.set)) === JSON.stringify(currentIds);
  if (value.connect !== undefined || value.disconnect !== undefined) {
    const connect = await targetIds(value.connect ?? []);
    const disconnect = await targetIds(value.disconnect ?? []);
    return Boolean(connect && disconnect && connect.every((id) => currentIds.includes(id)) && disconnect.every((id) => !currentIds.includes(id)));
  }
  return false;
}

async function relationCandidate(strapi: StrapiLike, uid: string, field: 'category' | 'product', data: Record<string, any>, current: any,
  parentUid: string, required = true): Promise<{ target?: string; errors: CatalogErrorItem[] }> {
  if (!Object.hasOwn(data, field)) return { target: relationDocumentId(current?.[field]), errors: [] };
  return resolveRelation(strapi, parentUid, relationDocumentId(current?.[field]), data[field], field, required);
}

async function completeVariants(strapi: StrapiLike, productId: string, categoryId: string, definitions: AttributeDefinition[]): Promise<any[]> {
  const variants = (await Promise.all(['draft', 'published'].map((status) => allRows(strapi, UIDS.variant, status as any,
    { product: { populate: { category: true } } }).then((rows) => rows.filter((row) => row.product?.documentId === productId))))).flat();
  return variants.filter((variant) => variant.product?.category?.documentId === categoryId &&
    validateVariant(variant, [], definitions, categoryId, true).length === 0);
}

async function productHasCompleteVariant(strapi: StrapiLike, productId: string, categoryId: string,
  definitions: AttributeDefinition[], replacement?: { documentId?: string; candidate: any; replacePublished: boolean },
  excludedIds: string[] = []): Promise<boolean> {
  const rows = (await Promise.all(['draft', 'published'].map((status) => allRows(strapi, UIDS.variant, status as any,
    { product: { populate: { category: true } } }).then((items) => items.map((item) => ({ ...item, __snapshot: status }))))))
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
    const categoryId = product?.category?.documentId;
    if (!product || !categoryId) continue;
    const definitions = await definitionsFor(strapi, categoryId);
    if (!(await productHasCompleteVariant(strapi, productId, categoryId, definitions, replacement, excludedIds))) {
      throw await createNativeValidationError([issue('variants', 'A retained published product must keep a complete stored variant.', 'INCOMPLETE_PUBLICATION')]);
    }
  }
}

async function validateRecord(strapi: StrapiLike, uid: string, documentId: string | undefined, data: Record<string, any>, status: string | undefined): Promise<void> {
  const current = documentId ? await strapi.documents(uid).findOne({ documentId, status: 'draft', populate: {
    category: true, product: { populate: { category: true } }, products: true, variants: true,
  } }) : undefined;
  const candidate = { ...(uid === UIDS.definition ? { required: false } : {}), ...(current ?? {}), ...data };
  const publish = status === 'published' || status === 'publish';
  const errors: CatalogErrorItem[] = [];

  for (const field of inverseFields[uid] ?? []) {
    if (Object.hasOwn(data, field)) {
      const targetUid = uid === UIDS.category ? UIDS.product : UIDS.variant;
      if (!(await unchangedInverseEcho(strapi, targetUid, data[field], current?.[field]))) {
        errors.push(issue(field, 'Inverse relations are read-only.', 'RELATIONSHIP_CONFLICT'));
      }
    }
  }
  if (!documentId && publish) errors.push(issue('status', 'Create drafts first, then use an authorized Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED'));

  if (uid === UIDS.category) {
    const defs = await definitionsFor(strapi, documentId ?? '__new__');
    errors.push(...validateCategory(candidate, defs, documentId ?? '__new__', publish));
  } else if (uid === UIDS.definition) {
    const parent = await relationCandidate(strapi, uid, 'category', data, current, UIDS.category);
    errors.push(...parent.errors);
    const categoryId = parent.target;
    if (!categoryId) errors.push(issue('category', 'A logical category is required.', 'RELATIONSHIP_CONFLICT'));
    if (typeof candidate.key !== 'string' || typeof candidate.level !== 'string' || typeof candidate.valueType !== 'string' || typeof candidate.required !== 'boolean') {
      errors.push(issue('definition', 'All definition fields must have their declared type.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
    } else if (categoryId) {
      const definitions = await definitionRows(strapi);
      const typed = { documentId, categoryId, key: candidate.key, level: candidate.level,
        valueType: candidate.valueType, required: candidate.required } as AttributeDefinition;
      const [categoriesDraft, categoriesPublished, productsDraft, productsPublished, variantsDraft, variantsPublished] = await Promise.all([
        allRows(strapi, UIDS.category, 'draft'), allRows(strapi, UIDS.category, 'published'),
        allRows(strapi, UIDS.product, 'draft', { category: true }), allRows(strapi, UIDS.product, 'published', { category: true }),
        allRows(strapi, UIDS.variant, 'draft', { product: { populate: { category: true } } }),
        allRows(strapi, UIDS.variant, 'published', { product: { populate: { category: true } } }),
      ]);
      const byLevel = candidate.level === 'category' ? [categoriesDraft, categoriesPublished]
        : candidate.level === 'product' ? [productsDraft, productsPublished] : [variantsDraft, variantsPublished];
      const affected = byLevel.flat().filter((row) => (candidate.level === 'category' ? row.documentId :
        candidate.level === 'product' ? row.category?.documentId : row.product?.category?.documentId) === categoryId)
        .map((row) => ({ documentId: row.documentId, attributes: row.attributes }));
      if (current && (current.key !== candidate.key || current.level !== candidate.level || relationDocumentId(current.category) !== categoryId)) {
        const oldIndexes = current.level === 'category' ? [categoriesDraft, categoriesPublished]
          : current.level === 'product' ? [productsDraft, productsPublished] : [variantsDraft, variantsPublished];
        const oldReferenced = oldIndexes.flat().some((row) => {
          const rowCategory = current.level === 'category' ? row.documentId : current.level === 'product'
            ? row.category?.documentId : row.product?.category?.documentId;
          return rowCategory === relationDocumentId(current.category) && row.attributes && Object.hasOwn(row.attributes, current.key);
        });
        if (oldReferenced) errors.push(issue('key', 'Cannot change a referenced definition identity.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
      }
      errors.push(...validateDefinitionSave(typed, definitions, affected));
    }
  } else if (uid === UIDS.product) {
    const parent = await relationCandidate(strapi, uid, 'category', data, current, UIDS.category);
    errors.push(...parent.errors);
    const categoryId = parent.target;
    if (categoryId) {
      const definitions = await definitionsFor(strapi, categoryId);
      const versions = documentId ? await Promise.all(['draft', 'published'].map((version) =>
        strapi.documents(uid).findOne({ documentId, status: version, populate: { category: true } }))) : [];
      const variants = documentId ? await completeVariants(strapi, documentId, categoryId, definitions) : [];
      const publishedCategory = publish ? await strapi.documents(UIDS.category).findOne({ documentId: categoryId, status: 'published' }) : undefined;
      if (publish && !publishedCategory) errors.push(issue('category', 'Publish the parent category before its product.', 'INCOMPLETE_PUBLICATION'));
      errors.push(...validateProduct({ ...candidate, variants }, versions.filter(Boolean).map((version: any) => ({
        documentId: version.documentId, published: Boolean(version.publishedAt), parentId: version.category?.documentId,
      })), definitions, categoryId, publish));
    } else errors.push(issue('category', 'A logical category is required.', 'RELATIONSHIP_CONFLICT'));
  } else {
    const parent = await relationCandidate(strapi, uid, 'product', data, current, UIDS.product);
    errors.push(...parent.errors);
    const parentId = parent.target;
    if (!parentId) errors.push(issue('product', 'A logical parent is required.', 'RELATIONSHIP_CONFLICT'));
    const parentDraft = parentId ? await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'draft', populate: { category: true } }) : undefined;
    const parentPublished = publish && parentId ? await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'published', populate: { category: true } }) : undefined;
    if (publish && !parentPublished) errors.push(issue('product', 'Publish the parent product before its variant.', 'INCOMPLETE_PUBLICATION'));
    const categoryId = (parentDraft ?? parentPublished)?.category?.documentId;
    if (uid === UIDS.variant && documentId && parentId) {
      const published = await strapi.documents(UIDS.variant).findOne({ documentId, status: 'published', populate: { product: true } });
      if (published && published.product?.documentId !== parentId) errors.push(issue('product', 'Unpublish the variant before changing its logical product.', 'RELATIONSHIP_CONFLICT'));
    }
    if (uid === UIDS.variant && typeof candidate.sku === 'string') {
      const [drafts, published] = await Promise.all([allRows(strapi, UIDS.variant, 'draft'), allRows(strapi, UIDS.variant, 'published')]);
      const owners = [...drafts, ...published].map((row) => ({ documentId: row.documentId, sku: row.sku })).filter((row) => typeof row.sku === 'string');
      const conflict = findSkuConflict({ documentId: documentId ?? '__new__', sku: candidate.sku }, owners);
      if (conflict) errors.push(issue('sku', 'SKU belongs to another logical variant.', 'SKU_CONFLICT'));
    }
    if (uid === UIDS.variant) errors.push(...validateCommercial(candidate, publish));
    if (categoryId) {
      const definitions = await definitionsFor(strapi, categoryId);
      errors.push(...validateAttributeMap(candidate.attributes, definitions, categoryId, uid === UIDS.product ? 'product' : 'variant', publish));
      if (uid === UIDS.variant && parentId && errors.length === 0) {
        const oldParentId = relationDocumentId(current?.product);
        const replacement = { documentId, candidate: { ...candidate, product: { documentId: parentId, category: { documentId: categoryId } } }, replacePublished: publish };
        await validateRetainedVariantState(strapi, [oldParentId ?? '', parentId], replacement);
      }
    }
  }
  if (errors.length) throw await createNativeValidationError(errors);
}

async function validateDelete(strapi: StrapiLike, uid: string, documentId: string, deletingIds: string[] = [documentId]): Promise<void> {
  if (uid === UIDS.category || uid === UIDS.product) {
    const childUid = uid === UIDS.category ? UIDS.product : UIDS.variant;
    const field = uid === UIDS.category ? 'category' : 'product';
    const dependents = await Promise.all(['draft', 'published'].map((status) => findAll(strapi, childUid, {
      status, filters: { [field]: { documentId } },
    })));
    const definitions = uid === UIDS.category ? await findAll(strapi, UIDS.definition, { filters: { category: { documentId } } }) : [];
    if (dependents.flat().length || definitions.length) throw await createNativeValidationError([
      issue('documentId', 'Referenced catalog records cannot be deleted.', 'RELATIONSHIP_CONFLICT'),
    ]);
  }
  if (uid === UIDS.definition) {
    const definition = await strapi.documents(UIDS.definition).findOne({ documentId, populate: { category: true } });
    if (!definition) return;
    const graphs = await Promise.all([
      allRows(strapi, UIDS.category, 'draft'), allRows(strapi, UIDS.category, 'published'),
      allRows(strapi, UIDS.product, 'draft', { category: true }), allRows(strapi, UIDS.product, 'published', { category: true }),
      allRows(strapi, UIDS.variant, 'draft', { product: { populate: { category: true } } }),
      allRows(strapi, UIDS.variant, 'published', { product: { populate: { category: true } } }),
    ]);
    const selected = definition.level === 'category' ? [graphs[0], graphs[1]] : definition.level === 'product'
      ? [graphs[2], graphs[3]] : [graphs[4], graphs[5]];
    const maps = selected.flat().filter((row) => (definition.level === 'category' ? row.documentId : definition.level === 'product'
      ? row.category?.documentId : row.product?.category?.documentId) === definition.category?.documentId)
      .map((row) => ({ documentId: row.documentId, attributes: row.attributes }));
    const errors = validateDefinitionDelete({ categoryId: definition.category?.documentId, key: definition.key,
      level: definition.level, valueType: definition.valueType, required: definition.required }, maps);
    if (errors.length) throw await createNativeValidationError(errors);
  }
  if (uid === UIDS.variant) {
    const selected = (await Promise.all(deletingIds.map((id) => Promise.all(['draft', 'published'].map((status) =>
      strapi.documents(uid).findOne({ documentId: id, status, populate: { product: { populate: { category: true } } } })))))).flat(2).filter(Boolean);
    const productIds = [...new Set(selected.map((row: any) => row.product?.documentId).filter(Boolean))] as string[];
    await validateRetainedVariantState(strapi, productIds, undefined, deletingIds);
  }
}

async function validateDiscard(strapi: StrapiLike, uid: string, documentId: string): Promise<void> {
  const [published, draft] = await Promise.all(['published', 'draft'].map((status) => strapi.documents(uid).findOne({ documentId, status,
    populate: { category: true, product: { populate: { category: true } } }, })));
  if (!published) {
    if (uid === UIDS.variant && draft?.product?.documentId) {
      await validateRetainedVariantState(strapi, [draft.product.documentId], undefined, [documentId]);
    }
    return;
  }
  if (uid === UIDS.product || uid === UIDS.variant) {
    const field = uid === UIDS.product ? 'category' : 'product';
    const parent = relationDocumentId(published[field]) ?? relationDocumentId(draft?.[field]);
    if (!parent) throw await createNativeValidationError([issue(field, 'Discard would lose the retained logical parent.', 'RELATIONSHIP_CONFLICT')]);
    if (!published[field]?.documentId && draft?.[field]?.documentId) {
      throw await createNativeValidationError([issue(field, 'Discard cannot remove the only retained parent anchor.', 'RELATIONSHIP_CONFLICT')]);
    }
  }
  if (uid === UIDS.variant) {
    const productId = relationDocumentId(published.product) ?? relationDocumentId(draft?.product);
    const product = productId ? await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } }) : undefined;
    if (product?.category?.documentId) {
      const definitions = await definitionsFor(strapi, product.category.documentId);
      const errors = validateVariant(published, [], definitions, product.category.documentId, true);
      if (errors.length) throw await createNativeValidationError(errors);
      await validateRetainedVariantState(strapi, [productId!], {
        documentId,
        candidate: { ...published, product: { documentId: productId, category: product.category } },
        replacePublished: false,
      });
    }
  }
}

async function validatePostcondition(strapi: StrapiLike, uid: string, action: string, documentId: string): Promise<void> {
  if (action === 'delete' || action === 'deleteMany') {
    const remaining = await strapi.documents(uid).findOne({ documentId });
    if (remaining) throw await createNativeValidationError([issue('documentId', 'Delete postcondition failed; document still exists.', 'RELATIONSHIP_CONFLICT')]);
    return;
  }
  if (action === 'unpublish' || action === 'unpublishMany') {
    const stillPublished = await strapi.documents(uid).findOne({ documentId, status: 'published' });
    if (stillPublished) throw await createNativeValidationError([issue('status', 'Unpublish postcondition failed.', 'RELATIONSHIP_CONFLICT')]);
  }
  const status = action === 'publish' || action === 'publishMany' ? 'published' : 'draft';
  const saved = await strapi.documents(uid).findOne({ documentId, ...(uid === UIDS.definition ? {} : { status }),
    populate: { category: true, product: { populate: { category: true } } } });
  if (!saved) throw await createNativeValidationError([issue('documentId', 'Native operation did not preserve the expected document snapshot.', 'RELATIONSHIP_CONFLICT')]);
  const parent = uid === UIDS.product ? saved.category : uid === UIDS.variant ? saved.product : uid === UIDS.definition ? saved.category : undefined;
  if ((uid === UIDS.product || uid === UIDS.variant || uid === UIDS.definition) && !parent?.documentId) {
    throw await createNativeValidationError([issue(uid === UIDS.product ? 'category' : uid === UIDS.variant ? 'product' : 'category', 'Native operation lost its required logical parent.', 'RELATIONSHIP_CONFLICT')]);
  }
}

async function validateParentGraphTransition(strapi: StrapiLike, uid: string, action: 'publish' | 'publishMany' | 'unpublish' | 'unpublishMany', documentId: string): Promise<void> {
  const publishing = action === 'publish' || action === 'publishMany';
  if (uid === UIDS.category) {
    const categoryDraft = await strapi.documents(UIDS.category).findOne({ documentId, status: 'draft' });
    const definitions = await findAll(strapi, UIDS.definition, { filters: { category: { documentId } }, populate: { category: true } });
    if (definitions.some((definition) => definition.category?.documentId !== documentId || definition.category?.id !== categoryDraft?.id)) {
      throw await createNativeValidationError([issue('category', 'Attribute definitions must retain the category draft anchor.', 'RELATIONSHIP_CONFLICT')]);
    }
    const products = await findAll(strapi, UIDS.product, { status: 'draft', filters: { category: { documentId } }, populate: { category: true } });
    for (const draft of products) {
      if (draft.category?.documentId !== documentId) throw await createNativeValidationError([issue('category', 'Product draft lost its logical category anchor.', 'RELATIONSHIP_CONFLICT')]);
      if (publishing) {
        const published = await strapi.documents(UIDS.product).findOne({ documentId: draft.documentId, status: 'published', populate: { category: true } });
        if (published && published.category?.documentId !== documentId) throw await createNativeValidationError([issue('category', 'Republishing the category failed to restore a published product relation.', 'RELATIONSHIP_CONFLICT')]);
      }
    }
  }
  if (uid === UIDS.product) {
    const variants = await findAll(strapi, UIDS.variant, { status: 'draft', filters: { product: { documentId } }, populate: { product: true } });
    for (const draft of variants) {
      if (draft.product?.documentId !== documentId) throw await createNativeValidationError([issue('product', 'Variant draft lost its logical product anchor.', 'RELATIONSHIP_CONFLICT')]);
      if (publishing) {
        const published = await strapi.documents(UIDS.variant).findOne({ documentId: draft.documentId, status: 'published', populate: { product: true } });
        if (published && published.product?.documentId !== documentId) throw await createNativeValidationError([issue('product', 'Republishing the product failed to restore a published variant relation.', 'RELATIONSHIP_CONFLICT')]);
      }
    }
  }
}

export function registerCatalogMutationBoundary(strapi: StrapiLike): void {
  const guarded = new Set(Object.values(UIDS));
  strapi.documents.use(async (context: any, next: () => Promise<any>) => {
    if (!guarded.has(context.uid) || !mutatingActions.has(context.action)) return next();
    return withCatalogTransaction(strapi, 'exclusive', async () => {
      const bulk = context.action.endsWith('Many');
      const ids = bulk ? uniqueIds(context.params.documentIds ?? context.params.ids) :
        typeof context.params.documentId === 'string' ? [context.params.documentId] : [];
      if (bulk && !ids.length) throw await createNativeValidationError([issue('documentIds', 'Bulk operation requires document IDs.', 'RELATIONSHIP_CONFLICT')]);
      if (context.action === 'update' && context.params.status === 'published') {
        throw await createNativeValidationError([issue('status', 'Use the authorized native Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED')]);
      }
      if (context.action === 'create' || context.action === 'update') {
        await validateRecord(strapi, context.uid, context.params.documentId, context.params.data ?? {}, context.params.status);
      }
      if (context.action === 'publish' || context.action === 'publishMany') {
        for (const documentId of ids) await validateRecord(strapi, context.uid, documentId, {}, 'published');
      }
      if (context.action === 'delete' || context.action === 'deleteMany') {
        for (const documentId of ids) await validateDelete(strapi, context.uid, documentId, ids);
      }
      if (context.action === 'discardDraft') await validateDiscard(strapi, context.uid, context.params.documentId);

      const result = await next();
      const resultId = result?.documentId;
      if (context.action === 'clone' && resultId) await validateRecord(strapi, context.uid, resultId, {}, 'draft');
      const postIds = bulk ? ids : [resultId ?? context.params.documentId].filter((id): id is string => typeof id === 'string');
      if (context.action === 'create' || context.action === 'update' || context.action === 'publish' || context.action === 'unpublish' ||
        context.action === 'discardDraft' || context.action === 'clone' || bulk || context.action === 'delete') {
        for (const documentId of postIds) await validatePostcondition(strapi, context.uid, context.action, documentId);
      }
      if (context.action === 'publish' || context.action === 'publishMany' || context.action === 'unpublish' || context.action === 'unpublishMany') {
        for (const documentId of postIds) await validateParentGraphTransition(strapi, context.uid, context.action, documentId);
      }
      if ((context.action === 'publish' || context.action === 'publishMany') && context.uid === UIDS.variant) {
        for (const documentId of postIds) {
          const variant = await strapi.documents(UIDS.variant).findOne({ documentId, status: 'published', populate: { product: { populate: { category: true } } } });
          const productId = relationDocumentId(variant?.product);
          const product = productId ? await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } }) : undefined;
          if (!product?.category?.documentId) throw await createNativeValidationError([issue('product', 'A published variant must retain its published product and category chain.', 'INCOMPLETE_PUBLICATION')]);
        }
      }
      return result;
    });
  });
}
