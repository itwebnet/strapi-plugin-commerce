import { createRequire } from 'node:module';
import { join } from 'node:path';

export type CatalogErrorItem = {
  path: string;
  message: string;
  reason: string;
  references?: Array<{ uid: string; documentId: string; field: string; status?: 'draft' | 'published' }>;
};

type ValidationPathSegment = string | number;
type ValidationErrorConstructor = new (message: string, details?: unknown) => Error;
type StrapiUtilsModule = { errors?: { ValidationError?: ValidationErrorConstructor } };
type ModuleLoader = (specifier: string) => Promise<StrapiUtilsModule>;
type NativeReadable = {
  can: (action: string, entity?: unknown, field?: string) => boolean;
  sanitizeOutput: (entity: unknown, options?: { action?: string }) => Promise<Record<string, unknown>>;
};
type ValidationStrapi = {
  requestContext?: { get?: () => { state?: { userAbility?: unknown } } | undefined };
  documents?: (uid: string) => { findOne: (params: Record<string, unknown>) => Promise<Record<string, unknown> | null> };
  plugin?: (name: string) => { service: (name: string) => { create: (args: { userAbility: unknown; model: string }) => NativeReadable } };
};
const strapiByRoot = new Map<string, ValidationStrapi>();

const roots = new Set([
  'attributes', 'allowedValues', 'displayName', 'key', 'level', 'valueType', 'required', 'category', 'product',
  'sku', 'priceAmount', 'currency', 'stock', 'name', 'status', 'documentId', 'variants',
]);
const safeReason = /^[A-Z][A-Z0-9_]{0,47}$/;
const safeSegment = /^[A-Za-z][A-Za-z0-9_]*$/;
const safeField = /^(?:attributes|allowedValues|category|product|variants|displayName|key|level|valueType|required|sku|priceAmount|currency|stock|name|status|documentId)$/;
const conflictReasons = new Set([
  'ATTRIBUTE_DEFINITION_CONFLICT', 'ATTRIBUTE_VALUE_INVALID', 'RELATIONSHIP_CONFLICT', 'INCOMPLETE_PUBLICATION', 'SKU_CONFLICT',
]);

export function registerValidationContext(root: string, strapi: ValidationStrapi): void {
  strapiByRoot.set(root, strapi);
}

function safeNativeError(error: CatalogErrorItem, redactDetail = false): { path: ValidationPathSegment[]; message: string; reason: string } {
  const segments = error.path.split('.');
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

function genericConflict(reason: string): CatalogErrorItem {
  return { path: 'attributes', message: 'A saved catalog record conflicts with this change.', reason };
}

/** Use the pinned Content Manager checker for entity and conditional field access. */
export async function projectConflictErrors(strapi: ValidationStrapi | undefined, errors: CatalogErrorItem[]): Promise<CatalogErrorItem[]> {
  const context = strapi?.requestContext?.get?.();
  const ability = context?.state?.userAbility;
  const ordinary: CatalogErrorItem[] = [];
  const byReason = new Map<string, CatalogErrorItem[]>();
  for (const error of errors) {
    if ((conflictReasons.has(error.reason) && error.reason !== 'ATTRIBUTE_VALUE_INVALID') || error.references?.length) {
      const list = byReason.get(error.reason) ?? [];
      list.push(error);
      byReason.set(error.reason, list);
    } else ordinary.push(error);
  }

  const projected: CatalogErrorItem[] = [...ordinary];
  for (const [reason, group] of byReason) {
    const readable: string[] = [];
    let hidden = false;
    if (strapi?.documents && strapi.plugin && ability) {
      for (const error of group) {
        for (const reference of error.references ?? []) {
          if (!safeField.test(reference.field) || !reference.documentId || !reference.uid) { hidden = true; continue; }
          try {
            const row = await strapi.documents(reference.uid).findOne({
              documentId: reference.documentId,
              ...(reference.status ? { status: reference.status } : {}),
            });
            if (!row) { hidden = true; continue; }
            const checker = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ability, model: reference.uid });
            if (!checker.can('read', row) || !checker.can('read', row, reference.field)) { hidden = true; continue; }
            const sanitized = await checker.sanitizeOutput(row, { action: 'read' });
            if (sanitized.documentId !== reference.documentId || !Object.hasOwn(sanitized, reference.field)) { hidden = true; continue; }
            readable.push(`${reference.documentId}.${reference.field}`);
          } catch {
            hidden = true;
          }
        }
      }
    } else hidden = true;

    const unique = [...new Set(readable)];
    if (unique.length) {
      projected.push({ path: 'attributes', message: `Conflicting saved records need repair: ${unique.join(', ')}.${hidden ? ' Additional affected records are not visible.' : ''}`, reason });
    } else projected.push(genericConflict(reason));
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
