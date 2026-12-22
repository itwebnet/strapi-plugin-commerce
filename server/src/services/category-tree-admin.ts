import { UIDS } from '../uids';
import { orderCategorySiblings, placeCategory } from './category-service';
import { withCatalogTransaction, withReadLock } from './catalog-transaction';

const READ = 'plugin::content-manager.explorer.read';
const UPDATE = 'plugin::content-manager.explorer.update';
const FIELDS = ['documentId', 'name', 'parentDocumentId', 'sortOrder', 'publishedAt'] as const;

function checkerFor(strapi: any, action = READ) {
  const ability = strapi.requestContext?.get?.()?.state?.userAbility;
  if (!ability) throw new Error('Category tree is unavailable.');
  const checker = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ability, model: UIDS.category });
  if (!checker.can(action)) throw new Error('Category tree is unavailable.');
  return { checker, action };
}

function canFields(checker: any, action: string, row: any, fields: readonly string[]): boolean {
  try { return checker.can(action, row) && fields.every((field) => checker.can(action, row, field)); }
  catch { return false; }
}

async function canReadFields(checker: any, row: any, fields: readonly string[]): Promise<boolean> {
  const ordinaryFields = fields.filter((field) => field !== 'documentId' && field !== 'publishedAt');
  if (!canFields(checker, READ, row, ordinaryFields)) return false;
  const sanitized = await checker.sanitizeOutput(row);
  return fields.every((field) => Object.hasOwn(sanitized, field) &&
    (sanitized[field] === row[field] || (field === 'publishedAt' && row[field] instanceof Date &&
      sanitized[field] instanceof Date && sanitized[field].getTime() === row[field].getTime())));
}

async function assertReadableRows(checker: any, rows: any[], fields: readonly string[]) {
  for (const row of rows) {
    if (!row.documentId || !await canReadFields(checker, row, fields)) throw new Error();
  }
}

/** Native CM scalar placement writes must not bypass the tree's record and field boundary. */
export async function assertNativeCategoryPlacementAccess(strapi: any, rows: any[], current: any,
  data: Record<string, any>, clone: boolean): Promise<void> {
  const ability = strapi.requestContext?.get?.()?.state?.userAbility;
  if (!ability) return; // Trusted server-side Document Service calls still undergo graph validation.
  const sourceParent = current?.parentDocumentId ?? null;
  const destinationParent = Object.hasOwn(data, 'parentDocumentId') ? data.parentDocumentId ?? null : sourceParent;
  const parentChanged = destinationParent !== sourceParent;
  const rankChanged = current && Object.hasOwn(data, 'sortOrder') && data.sortOrder !== (current.sortOrder ?? 0);
  if (!parentChanged && (clone || !current ? destinationParent === null : !rankChanged)) return;
  const { checker: readChecker } = checkerFor(strapi);
  const related = rows.filter((row) => row.documentId === destinationParent ||
    row.documentId === sourceParent || (row.parentDocumentId ?? null) === destinationParent ||
    (current && !clone && (row.parentDocumentId ?? null) === sourceParent));
  await assertReadableRows(readChecker, related, FIELDS);
  if (destinationParent !== null && !rows.some((row) => row.documentId === destinationParent)) throw new Error();
  if (current && !clone) {
    const { checker } = checkerFor(strapi, UPDATE);
    const changed = [...(parentChanged ? ['parentDocumentId'] : []),
      ...(rankChanged ? ['sortOrder'] : [])];
    if (!canFields(checker, UPDATE, current, changed)) throw new Error();
  }
}

function safeRow(row: any, publishedIds: Set<string>) {
  return { documentId: row.documentId, name: row.name, parentDocumentId: row.parentDocumentId ?? null,
    sortOrder: row.sortOrder ?? 0, published: publishedIds.has(row.documentId) };
}

async function findDrafts(strapi: any): Promise<any[]> {
  return strapi.documents(UIDS.category).findMany({ status: 'draft' });
}

async function publishedIds(strapi: any, checker: any): Promise<Set<string>> {
  const rows = await strapi.documents(UIDS.category).findMany({ status: 'published' });
  await assertReadableRows(checker, rows, ['documentId', 'publishedAt']);
  return new Set(rows.map((row: any) => row.documentId).filter((id: unknown): id is string => typeof id === 'string'));
}

function buildTree(rows: any[], published: Set<string>) {
  const safe = rows.map((row) => safeRow(row, published));
  const byId = new Map(safe.map((row) => [row.documentId, row]));
  const build = (parent: string | null, seen: Set<string>): any[] => orderCategorySiblings([...byId.values()], parent)
    .filter((row) => !seen.has(row.documentId))
    .map((row) => ({ ...row, children: build(row.documentId, new Set([...seen, row.documentId])) }));
  return build(null, new Set());
}

export async function readCategoryTreeAdmin(strapi: any): Promise<{ data: ReturnType<typeof safeRow>[] }> {
  try {
    return await withReadLock(strapi, async () => {
      const { checker } = checkerFor(strapi);
      const rows = await findDrafts(strapi);
      await assertReadableRows(checker, rows, FIELDS);
      return { data: buildTree(rows, await publishedIds(strapi, checker)) };
    });
  } catch { throw new Error('Category tree is unavailable.'); }
}

export async function placeCategoryAdmin(strapi: any, input: {
  documentId: string; parentDocumentId: string | null; beforeSiblingDocumentId?: string;
}): Promise<{ data: ReturnType<typeof safeRow>[] }> {
  try {
    return await withCatalogTransaction(strapi, 'exclusive', async () => {
      const { checker, action } = checkerFor(strapi, UPDATE);
      const readChecker = checkerFor(strapi).checker;
      const rows = await findDrafts(strapi);
      const moving = rows.find((row) => row.documentId === input.documentId);
      if (!moving) throw new Error();
      await assertReadableRows(readChecker, rows, FIELDS);
      await publishedIds(strapi, readChecker);
      const sourceParent = moving.parentDocumentId ?? null;
      if (sourceParent !== input.parentDocumentId && input.beforeSiblingDocumentId !== undefined) throw new Error();
      const changed = placeCategory(rows.map((row) => ({ documentId: row.documentId,
        parentDocumentId: row.parentDocumentId ?? null, sortOrder: row.sortOrder })), input.documentId,
      input.parentDocumentId, input.beforeSiblingDocumentId);
      if (!changed) throw new Error();
      const changedRows = changed.map((entry) => ({ entry, row: rows.find((row) => row.documentId === entry.documentId)! }))
        .filter(({ entry, row }) => entry.parentDocumentId !== (row.parentDocumentId ?? null) || entry.sortOrder !== (row.sortOrder ?? 0));
      const destinationParent = input.parentDocumentId === null ? undefined : rows.find((row) => row.documentId === input.parentDocumentId);
      if (input.parentDocumentId !== null && !destinationParent) throw new Error();
      const sourceSiblings = orderCategorySiblings(rows, sourceParent);
      const destinationSiblings = orderCategorySiblings(rows, input.parentDocumentId);
      const contextRows = [...new Map([...sourceSiblings, ...destinationSiblings, ...(destinationParent ? [destinationParent] : [])]
        .map((row) => [row.documentId, row])).values()];
      await assertReadableRows(readChecker, contextRows, ['documentId', 'name', 'parentDocumentId', 'sortOrder']);
      for (const { entry, row } of changedRows) {
        const fields = [
          ...(entry.parentDocumentId !== (row.parentDocumentId ?? null) ? ['parentDocumentId'] : []),
          ...(entry.sortOrder !== (row.sortOrder ?? 0) ? ['sortOrder'] : []),
        ];
        if (!canFields(checker, action, row, fields)) throw new Error();
      }
      // Check all permissions and stale placement conditions before the first native write.
      for (const { entry, row } of changedRows) {
        const data: Record<string, unknown> = {};
        if (entry.parentDocumentId !== (row.parentDocumentId ?? null)) data.parentDocumentId = entry.parentDocumentId;
        if (entry.sortOrder !== (row.sortOrder ?? 0)) data.sortOrder = entry.sortOrder;
        if (Object.keys(data).length) await strapi.documents(UIDS.category).update({ documentId: row.documentId, data });
      }
      const drafts = await findDrafts(strapi);
      await assertReadableRows(readChecker, drafts, FIELDS);
      const published = await publishedIds(strapi, readChecker);
      return { data: buildTree(drafts, published) };
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'ValidationError') throw error;
    throw new Error('Category placement is unavailable.');
  }
}
