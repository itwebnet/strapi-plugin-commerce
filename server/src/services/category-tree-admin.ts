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
  return { checker, action };
}

function canFields(checker: any, action: string, row: any, fields: readonly string[]): boolean {
  try { return checker.can(action, row) && fields.every((field) => checker.can(action, row, field)); }
  catch { return false; }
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
  if (rows.some((row: any) => !row.documentId || !canFields(checker, READ, row, ['documentId', 'publishedAt']))) throw new Error();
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
      const { checker, action } = checkerFor(strapi);
      const rows = await findDrafts(strapi);
      if (rows.some((row) => !row.documentId || !canFields(checker, action, row, FIELDS))) throw new Error();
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
      if (rows.some((row) => !canFields(readChecker, READ, row, FIELDS))) throw new Error();
      const sourceParent = moving.parentDocumentId ?? null;
      if (sourceParent !== input.parentDocumentId && input.beforeSiblingDocumentId !== undefined) throw new Error();
      const changed = placeCategory(rows.map((row) => ({ documentId: row.documentId,
        parentDocumentId: row.parentDocumentId ?? null, sortOrder: row.sortOrder })), input.documentId,
      input.parentDocumentId, input.beforeSiblingDocumentId);
      if (!changed) throw new Error();
      const changedRows = changed.map((entry) => ({ entry, row: rows.find((row) => row.documentId === entry.documentId)! }))
        .filter(({ entry, row }) => entry.parentDocumentId !== (row.parentDocumentId ?? null) || entry.sortOrder !== (row.sortOrder ?? 0));
      const destinationParent = input.parentDocumentId === null ? undefined : rows.find((row) => row.documentId === input.parentDocumentId);
      if (input.parentDocumentId !== null && (!destinationParent || !canFields(readChecker, READ, destinationParent, ['documentId', 'name']))) throw new Error();
      const sourceSiblings = orderCategorySiblings(rows, sourceParent);
      const destinationSiblings = orderCategorySiblings(rows, input.parentDocumentId);
      const contextRows = [...new Map([...sourceSiblings, ...destinationSiblings, ...(destinationParent ? [destinationParent] : [])]
        .map((row) => [row.documentId, row])).values()];
      if (contextRows.some((row) => !canFields(readChecker, READ, row, ['documentId', 'name', 'parentDocumentId', 'sortOrder']))) throw new Error();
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
      const published = await publishedIds(strapi, readChecker);
      return { data: buildTree(drafts, published) };
    });
  } catch { throw new Error('Category placement is unavailable.'); }
}
