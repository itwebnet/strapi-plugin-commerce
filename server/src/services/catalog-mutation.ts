import { UIDS } from '../uids';
import { CatalogValidationError, issue } from './errors';
import { validateAttributeMap, type AttributeDefinition } from './attribute-validation';
import { validateCommercial } from './commercial-validation';
import { findSkuConflict } from './catalog-integrity';
import { validateDefinitionSave, validateDefinitionDelete } from './attribute-definition-service';
import { validateCategory } from './category-service';
import { validateProduct } from './product-service';
import { validateVariant } from './variant-service';
import { withCatalogTransaction } from './catalog-transaction';

type StrapiLike = { documents: ((uid: string) => any) & { use: (middleware: (context: any, next: () => Promise<any>) => Promise<any>) => void }; db: any; contentTypes: Record<string, any> };
const mutatingActions = new Set(['create', 'update', 'delete', 'publish', 'unpublish', 'discardDraft']);
const inverseFields: Record<string, string[]> = {
  [UIDS.category]: ['products'],
  [UIDS.product]: ['variants'],
};

async function definitionsFor(strapi: StrapiLike, categoryId: string): Promise<AttributeDefinition[]> {
  const rows = await strapi.documents(UIDS.definition).findMany({ filters: { category: { documentId: categoryId } }, limit: 10000 });
  return rows.map((row: any) => ({ documentId: row.documentId, categoryId, key: row.key, level: row.level, valueType: row.valueType, required: row.required }));
}

async function allRows(strapi: StrapiLike, uid: string, status?: 'draft' | 'published'): Promise<any[]> {
  return strapi.documents(uid).findMany({ ...(status ? { status } : {}), limit: 10000, populate: '*' });
}

async function relationDocumentId(strapi: StrapiLike, parentUid: string, value: any): Promise<string | undefined> {
  if (!value) return undefined;
  if (typeof value.documentId === 'string') return value.documentId;
  if (value.connect || value.set) {
    const targets = [...(value.set ?? []), ...(value.connect ?? [])];
    if (!targets.length) return undefined;
    const resolved = (await Promise.all(targets.map((target: any) => relationDocumentId(strapi, parentUid, target))))
      .filter((target: string | undefined): target is string => Boolean(target));
    const unique = [...new Set(resolved)];
    return resolved.length === targets.length && unique.length === 1 ? unique[0] : undefined;
  }
  if (value.id !== undefined) {
    const entry = await strapi.db.query(parentUid).findOne({ where: { id: value.id }, select: ['documentId'] });
    return entry?.documentId;
  }
  return undefined;
}

async function relationIdSet(strapi: StrapiLike, uid: string, value: any): Promise<string[] | undefined> {
  if (!Array.isArray(value)) return undefined;
  const resolved = await Promise.all(value.map((item) => relationDocumentId(strapi, uid, item)));
  if (resolved.some((item) => !item)) return undefined;
  return [...new Set(resolved as string[])].sort();
}

async function unchangedInverseEcho(strapi: StrapiLike, uid: string, value: any, current: any): Promise<boolean> {
  const currentIds = [...new Set((current ?? []).map((item: any) => item.documentId).filter(Boolean))].sort();
  if (Array.isArray(value)) return JSON.stringify(await relationIdSet(strapi, uid, value)) === JSON.stringify(currentIds);
  if (!value || typeof value !== 'object') return false;
  if (value.set) return JSON.stringify(await relationIdSet(strapi, uid, value.set)) === JSON.stringify(currentIds);
  if (value.connect || value.disconnect) {
    const connect = await relationIdSet(strapi, uid, value.connect ?? []);
    const disconnect = await relationIdSet(strapi, uid, value.disconnect ?? []);
    return Boolean(connect && disconnect && connect.every((id) => currentIds.includes(id)) && disconnect.every((id) => !currentIds.includes(id)));
  }
  return false;
}

async function validateRecord(strapi: StrapiLike, uid: string, documentId: string | undefined, data: Record<string, any>, status: string | undefined): Promise<void> {
  const current = documentId ? await strapi.documents(uid).findOne({ documentId, status: 'draft', populate: '*' }) : undefined;
  const candidate = { ...(uid === UIDS.definition ? { required: false } : {}), ...(current ?? {}), ...data };
  const publish = status === 'published' || status === 'publish';
  const errors = [] as ReturnType<typeof issue>[];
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
    const categoryTarget = await relationDocumentId(strapi, UIDS.category, data.category ?? candidate.category);
    const categoryId = Object.hasOwn(data, 'category') ? categoryTarget : categoryTarget ?? current?.category?.documentId;
    if (Object.hasOwn(data, 'category') && !categoryTarget) errors.push(issue('category', 'Relation payload is unknown or conflicting.', 'RELATIONSHIP_CONFLICT'));
    if (!categoryId) errors.push(issue('category', 'A category is required.', 'RELATIONSHIP_CONFLICT'));
    if (typeof candidate.key !== 'string' || typeof candidate.level !== 'string' || typeof candidate.valueType !== 'string' || typeof candidate.required !== 'boolean') {
      errors.push(issue('definition', 'All definition fields must have their declared type.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
    } else if (categoryId) {
      const definitions = await allRows(strapi, UIDS.definition).then((rows) => rows.map((row) => ({
        documentId: row.documentId, categoryId: row.category?.documentId, key: row.key,
        level: row.level, valueType: row.valueType, required: row.required,
      })));
      const typed = { documentId, categoryId, key: candidate.key, level: candidate.level,
        valueType: candidate.valueType, required: candidate.required } as AttributeDefinition;
      const records = await Promise.all([allRows(strapi, UIDS.category, 'draft'), allRows(strapi, UIDS.category, 'published'),
        allRows(strapi, UIDS.product, 'draft'), allRows(strapi, UIDS.product, 'published'),
        allRows(strapi, UIDS.variant, 'draft'), allRows(strapi, UIDS.variant, 'published')]);
      const levelIndex = candidate.level === 'category' ? [0, 1] : candidate.level === 'product' ? [2, 3] : [4, 5];
      const affected = levelIndex.flatMap((index) => records[index]).filter((row) => {
        const rowCategory = row.documentId === categoryId ? categoryId : row.category?.documentId ?? row.product?.category?.documentId;
        return rowCategory === categoryId;
      }).map((row) => ({ documentId: row.documentId, attributes: row.attributes }));
      if (current && (current.key !== candidate.key || current.level !== candidate.level || current.category?.documentId !== categoryId)) {
        const oldIndexes = current.level === 'category' ? [0, 1] : current.level === 'product' ? [2, 3] : [4, 5];
        const oldReferenced = oldIndexes.flatMap((index) => records[index]).some((row) => {
          const rowCategory = row.documentId === current.category?.documentId ? current.category.documentId : row.category?.documentId ?? row.product?.category?.documentId;
          return rowCategory === current.category?.documentId && row.attributes && Object.hasOwn(row.attributes, current.key);
        });
        if (oldReferenced) errors.push(issue('key', 'Cannot change a referenced definition identity.', 'ATTRIBUTE_DEFINITION_CONFLICT'));
      }
      errors.push(...validateDefinitionSave(typed, definitions, affected));
    }
  } else if (uid === UIDS.product) {
    const categoryTarget = await relationDocumentId(strapi, UIDS.category, data.category ?? candidate.category);
    const categoryId = Object.hasOwn(data, 'category') ? categoryTarget : categoryTarget ?? current?.category?.documentId;
    if (Object.hasOwn(data, 'category') && !categoryTarget) errors.push(issue('category', 'Relation payload is unknown or conflicting.', 'RELATIONSHIP_CONFLICT'));
    if (!categoryId) errors.push(issue('category', 'A logical category is required.', 'RELATIONSHIP_CONFLICT'));
    if (categoryId) {
      const definitions = await definitionsFor(strapi, categoryId);
      const versions = documentId ? await Promise.all(['draft', 'published'].map((version) => strapi.documents(uid).findOne({ documentId, status: version, populate: { category: true } }).catch(() => undefined))) : [];
      const variants = documentId ? await Promise.all(['draft', 'published'].map((version) => strapi.documents(UIDS.variant).findMany({ filters: { product: { documentId } }, status: version, limit: 10000 }))).then((rows) => rows.flat()) : [];
      const completeVariants = variants.filter((variant: any) => validateCommercial(variant, true).length === 0 &&
        validateAttributeMap(variant.attributes, definitions, categoryId, 'variant', true).length === 0).map((variant: any) => ({ documentId: variant.documentId, complete: true }));
      const publishedCategory = publish ? await strapi.documents(UIDS.category).findOne({ documentId: categoryId, status: 'published' }).catch(() => undefined) : undefined;
      if (publish && !publishedCategory) errors.push(issue('category', 'Publish the parent category before its product.', 'INCOMPLETE_PUBLICATION'));
      errors.push(...validateProduct({ ...candidate, variants: completeVariants }, versions.filter(Boolean).map((version: any) => ({ documentId: version.documentId, published: Boolean(version.publishedAt), parentId: version.category?.documentId })), definitions, categoryId, publish));
    }
  } else {
    const parentField = 'product';
    const parentTarget = await relationDocumentId(strapi, UIDS.product, data[parentField] ?? candidate[parentField]);
    const parentId = Object.hasOwn(data, parentField) ? parentTarget : parentTarget ?? current?.[parentField]?.documentId;
    if (Object.hasOwn(data, parentField) && !parentTarget) errors.push(issue(parentField, 'Relation payload is unknown or conflicting.', 'RELATIONSHIP_CONFLICT'));
    if (!parentId) errors.push(issue(parentField, 'A logical parent is required.', 'RELATIONSHIP_CONFLICT'));
    const parent = uid === UIDS.variant && parentId ? await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'draft', populate: { category: true } }) : undefined;
    const categoryId = uid === UIDS.variant ? parent?.category?.documentId : parentId;
    if (uid === UIDS.variant && documentId && Object.hasOwn(data, 'product')) {
      const published = await strapi.documents(UIDS.variant).findOne({ documentId, status: 'published', populate: { product: true } }).catch(() => undefined);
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
      const defs = await definitionsFor(strapi, categoryId);
      errors.push(...validateAttributeMap(candidate.attributes, defs, categoryId, uid === UIDS.product ? 'product' : 'variant', publish));
    }
  }
  if (errors.length) throw new CatalogValidationError(errors);
}

export function registerCatalogMutationBoundary(strapi: StrapiLike): void {
  const guarded = new Set(Object.values(UIDS));
  strapi.documents.use(async (context: any, next: () => Promise<any>) => {
    if (!guarded.has(context.uid) || !mutatingActions.has(context.action)) return next();
    return withCatalogTransaction(strapi, 'exclusive', async () => {
      if (['create', 'update'].includes(context.action)) {
        await validateRecord(strapi, context.uid, context.params.documentId, context.params.data ?? {}, context.params.status);
      }
      if (context.action === 'publish') {
        await validateRecord(strapi, context.uid, context.params.documentId, {}, 'published');
      }
      if (context.action === 'update' && context.params.status === 'published') {
        throw new CatalogValidationError([issue('status', 'Use the authorized native Publish action.', 'EXPLICIT_PUBLICATION_REQUIRED')]);
      }
      if (context.action === 'discardDraft') {
        const published = await strapi.documents(context.uid).findOne({ documentId: context.params.documentId, status: 'published', populate: '*' }).catch(() => undefined);
        if (published) {
          const parentId = context.uid === UIDS.product ? published.category?.documentId : context.uid === UIDS.variant ? published.product?.documentId : undefined;
          if ((context.uid === UIDS.product || context.uid === UIDS.variant) && !parentId) throw new CatalogValidationError([issue('parent', 'Cannot discard a draft that would lose a retained parent.', 'RELATIONSHIP_CONFLICT')]);
          if (context.uid === UIDS.variant) {
            const product = await strapi.documents(UIDS.product).findOne({ documentId: parentId, status: 'draft', populate: { category: true } });
            const definitions = product?.category?.documentId ? await definitionsFor(strapi, product.category.documentId) : [];
            const problems = [...validateCommercial(published, true), ...validateAttributeMap(published.attributes, definitions, product?.category?.documentId, 'variant', true)];
            if (problems.length) throw new CatalogValidationError(problems);
          }
        }
      }
      if (context.action === 'delete' && context.uid === UIDS.definition && context.params.documentId) {
        const definition = await strapi.documents(UIDS.definition).findOne({ documentId: context.params.documentId, populate: { category: true } });
        if (definition) {
          const maps = (await Promise.all([allRows(strapi, UIDS.category, 'draft'), allRows(strapi, UIDS.category, 'published'),
            allRows(strapi, UIDS.product, 'draft'), allRows(strapi, UIDS.product, 'published'),
            allRows(strapi, UIDS.variant, 'draft'), allRows(strapi, UIDS.variant, 'published')]))
            .flatMap((rows, index) => {
              const indexes = definition.level === 'category' ? [0, 1] : definition.level === 'product' ? [2, 3] : [4, 5];
              return indexes.includes(index) ? rows : [];
            }).filter((row) => (row.documentId === definition.category?.documentId || row.category?.documentId === definition.category?.documentId || row.product?.category?.documentId === definition.category?.documentId) && row.attributes)
            .map((row) => ({ documentId: row.documentId, attributes: row.attributes }));
          const errors = validateDefinitionDelete({ categoryId: definition.category?.documentId, key: definition.key, level: definition.level, valueType: definition.valueType, required: definition.required }, maps);
          if (errors.length) throw new CatalogValidationError(errors);
        }
      }
      if (context.action === 'delete' && context.uid !== UIDS.variant) {
        const documentId = context.params.documentId;
        if (documentId) {
          const children = context.uid === UIDS.category
            ? [...await strapi.documents(UIDS.product).findMany({ filters: { category: { documentId } }, limit: 1 }),
              ...await strapi.documents(UIDS.definition).findMany({ filters: { category: { documentId } }, limit: 1 })]
            : context.uid === UIDS.product
              ? await strapi.documents(UIDS.variant).findMany({ filters: { product: { documentId } }, limit: 1 }) : [];
          if (children.length) throw new CatalogValidationError([issue('documentId', 'Referenced catalog records cannot be deleted.', 'RELATIONSHIP_CONFLICT')]);
        }
      }
      if (context.action === 'delete' && context.uid === UIDS.variant && context.params.documentId) {
        const variant = await strapi.documents(UIDS.variant).findOne({ documentId: context.params.documentId, status: 'draft', populate: { product: true } });
        const productId = variant?.product?.documentId;
        if (productId) {
          const snapshots = await Promise.all(['draft', 'published'].map((status) => strapi.documents(UIDS.variant).findMany({ filters: { product: { documentId: productId } }, status, limit: 10000 })));
          const remaining = snapshots.flat().filter((row: any) => row.documentId !== context.params.documentId);
          const product = await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } }).catch(() => undefined);
          if (product) {
            const definitions = await definitionsFor(strapi, product.category?.documentId);
            const complete = remaining.some((row: any) => validateCommercial(row, true).length === 0 && validateAttributeMap(row.attributes, definitions, product.category.documentId, 'variant', true).length === 0);
            if (!complete) throw new CatalogValidationError([issue('variants', 'Cannot remove the last complete stored variant of a retained published product.', 'INCOMPLETE_PUBLICATION')]);
          }
        }
      }
      const result = await next();
      const documentId = result?.documentId ?? context.params.documentId;
      if (context.action === 'delete' && documentId) {
        const remaining = await strapi.documents(context.uid).findOne({ documentId }).catch(() => undefined);
        if (remaining) throw new CatalogValidationError([issue('documentId', 'Delete postcondition failed; document still exists.', 'RELATIONSHIP_CONFLICT')]);
      }
      if (documentId && ['create', 'update', 'publish', 'unpublish', 'discardDraft'].includes(context.action)) {
        const expectedStatus = context.action === 'publish' ? 'published' : 'draft';
        const saved = await strapi.documents(context.uid).findOne({ documentId, ...(context.uid === UIDS.definition ? {} : { status: expectedStatus }), populate: '*' }).catch(() => undefined);
        if (!saved) throw new CatalogValidationError([issue('documentId', 'Native operation did not preserve the expected document snapshot.', 'RELATIONSHIP_CONFLICT')]);
        const parent = context.uid === UIDS.product ? saved.category : context.uid === UIDS.variant ? saved.product : context.uid === UIDS.definition ? saved.category : undefined;
        if ((context.uid === UIDS.product || context.uid === UIDS.variant || context.uid === UIDS.definition) && !parent?.documentId) {
          throw new CatalogValidationError([issue(context.uid === UIDS.product ? 'category' : context.uid === UIDS.variant ? 'product' : 'category', 'Native operation lost its required logical parent.', 'RELATIONSHIP_CONFLICT')]);
        }
        if (context.action === 'unpublish') {
          const stillPublished = await strapi.documents(context.uid).findOne({ documentId, status: 'published' }).catch(() => undefined);
          if (stillPublished) throw new CatalogValidationError([issue('status', 'Unpublish postcondition failed.', 'RELATIONSHIP_CONFLICT')]);
        }
      }
      if (context.action === 'publish' && context.uid === UIDS.variant) {
        // The preflight above validates complete variant fields. Parent chain is checked
        // here against the persisted result, still within the lock/savepoint.
        const variant = await strapi.documents(UIDS.variant).findOne({ documentId: result?.documentId ?? context.params.documentId, status: 'published', populate: { product: { populate: { category: true } } } });
        const productId = variant?.product?.documentId;
        if (!productId) throw new CatalogValidationError([issue('product', 'A published variant must retain its product relation.', 'RELATIONSHIP_CONFLICT')]);
        const product = await strapi.documents(UIDS.product).findOne({ documentId: productId, status: 'published', populate: { category: true } });
        if (!product) throw new CatalogValidationError([issue('product', 'Publish the parent product before its variant.', 'INCOMPLETE_PUBLICATION')]);
        const categoryId = product.category?.documentId;
        if (!categoryId || !(await strapi.documents(UIDS.category).findOne({ documentId: categoryId, status: 'published' }))) {
          throw new CatalogValidationError([issue('category', 'Publish the parent category before its variant.', 'INCOMPLETE_PUBLICATION')]);
        }
      }
      return result;
    });
  });
}
