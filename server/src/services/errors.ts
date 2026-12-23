import { createRequire } from 'node:module';
import { join } from 'node:path';

type ValidationPathSegment = string | number;
type NativeErrorPath = ValidationPathSegment[];
export type CatalogErrorItem = {
  path: string | NativeErrorPath;
  message: string;
  reason: string;
  /** Internal definition identity for permission-checking nested attribute feedback. */
  attributeDefinitionId?: string | null;
  references?: Array<{ uid: string; documentId: string; field: string; status?: 'draft' | 'published' }>;
};

type ValidationErrorConstructor = new (message: string, details?: unknown) => Error;
type StrapiUtilsModule = { errors?: { ValidationError?: ValidationErrorConstructor } };
type ModuleLoader = (specifier: string) => Promise<StrapiUtilsModule>;
type NativeReadable = {
  can: (action: string, entity?: unknown, field?: string) => boolean;
  sanitizeOutput: (entity: unknown) => Promise<Record<string, unknown>>;
};
type ValidationStrapi = {
  requestContext?: { get?: () => { state?: { userAbility?: unknown } } | undefined };
  documents?: (uid: string) => { findOne: (params: Record<string, unknown>) => Promise<Record<string, unknown> | null> };
  plugin?: (name: string) => { service: (name: string) => { create: (args: { userAbility: unknown; model: string }) => NativeReadable } };
};
const strapiByRoot = new Map<string, ValidationStrapi>();

const roots = new Set([
  'attributes', 'allowedValues', 'displayName', 'key', 'level', 'valueType', 'required', 'category', 'product',
  'sku', 'priceAmount', 'currency', 'stock', 'name', 'slug', 'unpublishBehavior', 'brand', 'status', 'documentId', 'variants', 'collections', 'media', 'parentDocumentId', 'sortOrder',
]);
const safeReason = /^[A-Z][A-Z0-9_]{0,47}$/;
const safeSegment = /^[A-Za-z][A-Za-z0-9_]*$/;
const safeField = /^(?:attributes|allowedValues|category|product|brand|brandDocumentId|variants|collections|media|displayName|key|level|valueType|required|sku|priceAmount|currency|stock|name|slug|unpublishBehavior|status|documentId|parentDocumentId|sortOrder)$/;
const NATIVE_READ_ACTION = 'plugin::content-manager.explorer.read';

export function registerValidationContext(root: string, strapi: ValidationStrapi): void {
  strapiByRoot.set(root, strapi);
}

function safeNativeError(error: CatalogErrorItem, redactDetail = false): { path: ValidationPathSegment[]; message: string; reason: string } {
  const segments = Array.isArray(error.path) ? error.path.map(String) : error.path.split('.');
  const root = segments[0];
  let valid = roots.has(root) && segments.length <= 2;
  if (valid && segments.length === 2) {
    valid = root === 'attributes' ? safeSegment.test(segments[1]) && !['__proto__', 'prototype', 'constructor'].includes(segments[1])
      : root === 'allowedValues' ? /^\d+$/.test(segments[1]) : false;
  }
  const path = valid ? segments : [roots.has(root) ? root : 'attributes'];
  return {
    path,
    message: redactDetail || !valid ? 'The supplied catalog change conflicts with an existing definition or value.' : error.message,
    reason: safeReason.test(error.reason) ? error.reason : 'INVALID_REQUEST',
  };
}

export async function createNativeValidationError(errors: CatalogErrorItem[], loader: ModuleLoader): Promise<Error> {
  const utilities = await loader('@strapi/utils');
  const ValidationError = utilities.errors?.ValidationError;
  if (!ValidationError) throw new Error('The pinned Strapi runtime does not expose errors.ValidationError.');
  const safe = errors.map((error) => safeNativeError(error));
  return new ValidationError(safe.map((error) => `${error.path.join('.')}: ${error.message}`).join('; '), { errors: safe });
}

export function issue(path: string, message: string, reason: string): CatalogErrorItem {
  return { path, message, reason };
}

/** Use the pinned Content Manager checker for entity and conditional field access. */
export async function projectConflictErrors(strapi: ValidationStrapi | undefined, errors: CatalogErrorItem[]): Promise<CatalogErrorItem[]> {
  const context = strapi?.requestContext?.get?.();
  const ability = context?.state?.userAbility;
  const ordinary: CatalogErrorItem[] = [];
  const hiddenOrdinary = new Set<string>();
  const canReadDefinition = async (id: string, key: string): Promise<boolean> => {
    if (!ability || !strapi?.documents || !strapi.plugin) return false;
    try {
      const uid = 'plugin::commerce.attribute-definition';
      const row = await strapi.documents(uid).findOne({ documentId: id });
      if (!row || row.documentId !== id) return false;
      const checker = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ability, model: uid });
      const fields = ['key', 'valueType', 'required', 'allowedValues'];
      if (!checker.can(NATIVE_READ_ACTION, row) || !fields.every((field) => checker.can(NATIVE_READ_ACTION, row, field))) return false;
      const output = await checker.sanitizeOutput(row);
      return output.documentId === id && output.key === key && fields.every((field) => Object.hasOwn(output, field));
    } catch { return false; }
  };
  const referenced = new Map<string, { safe: ReturnType<typeof safeNativeError>; readable: Set<string>; hidden: boolean }>();
  for (const error of errors) {
    if (!error.references?.length) {
      const safe = safeNativeError(error);
      if (safe.path[0] === 'attributes' && safe.path.length > 1 &&
        (!error.attributeDefinitionId || !await canReadDefinition(error.attributeDefinitionId, String(safe.path[1])))) {
        if (!hiddenOrdinary.has(safe.reason)) {
          hiddenOrdinary.add(safe.reason);
          ordinary.push({ path: ['attributes'], reason: safe.reason, message: 'A catalog characteristic conflicts with this change.' });
        }
      } else ordinary.push(safe);
      continue;
    }
    const safe = safeNativeError(error, true);
    // Cross-record paths belong to the edited root, not to an arbitrary affected map.
    // Redact nested keys before grouping so protected-key multiplicity cannot leak.
    safe.path = safe.path.slice(0, 1);
    const groupKey = `${safe.reason}:${JSON.stringify(safe.path)}`;
    const group = referenced.get(groupKey) ?? { safe, readable: new Set<string>(), hidden: false };
    for (const reference of error.references) {
      if (!safeField.test(reference.field) || !reference.documentId || !reference.uid || !ability || !strapi?.documents || !strapi.plugin) {
        group.hidden = true;
        continue;
      }
      try {
        const row = await strapi.documents(reference.uid).findOne({
          documentId: reference.documentId,
          ...(reference.status ? { status: reference.status } : {}),
        });
        if (!row) { group.hidden = true; continue; }
        const checker = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ability, model: reference.uid });
        if (!checker.can(NATIVE_READ_ACTION, row) || !checker.can(NATIVE_READ_ACTION, row, reference.field)) {
          group.hidden = true;
          continue;
        }
        const sanitized = await checker.sanitizeOutput(row);
        if (sanitized.documentId !== reference.documentId || !Object.hasOwn(sanitized, reference.field)) {
          group.hidden = true;
          continue;
        }
        group.readable.add(`${reference.documentId}.${reference.field}`);
      } catch {
        group.hidden = true;
      }
    }
    referenced.set(groupKey, group);
  }
  const projected = [...ordinary];
  for (const group of referenced.values()) {
    const visible = [...group.readable];
    projected.push({
      path: group.safe.path,
      reason: group.safe.reason,
      message: visible.length
        ? `This change conflicts with readable saved records: ${visible.join(', ')}.${group.hidden ? ' Additional affected records are not visible.' : ''}`
        : 'A saved catalog record conflicts with this change.',
    });
  }
  return projected;
}

export async function createHostValidationError(appRoot: string, errors: CatalogErrorItem[], strapi?: ValidationStrapi): Promise<Error> {
  const hostRequire = createRequire(join(appRoot, 'package.json'));
  const frameworkRequire = createRequire(hostRequire.resolve('@strapi/strapi'));
  const coreRequire = createRequire(frameworkRequire.resolve('@strapi/core'));
  const projected = await projectConflictErrors(strapi ?? strapiByRoot.get(appRoot), errors);
  return createNativeValidationError(projected, async () => coreRequire('@strapi/utils'));
}
