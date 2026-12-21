import { createRequire } from 'node:module';
import { join } from 'node:path';

export type CatalogErrorItem = {
  path: string;
  message: string;
  reason: string;
  references?: Array<{ uid: string; documentId: string; field: string; status?: 'draft' | 'published' }>;
};

type ValidationErrorConstructor = new (message: string, details?: unknown) => Error;
type StrapiUtilsModule = { errors?: { ValidationError?: ValidationErrorConstructor } };
type ModuleLoader = (specifier: string) => Promise<StrapiUtilsModule>;
const strapiByRoot = new Map<string, any>();

export function registerValidationContext(root: string, strapi: any): void {
  strapiByRoot.set(root, strapi);
}

export async function createNativeValidationError(
  errors: CatalogErrorItem[],
  loader: ModuleLoader,
): Promise<Error> {
  const utilities = await loader('@strapi/utils');
  const ValidationError = utilities.errors?.ValidationError;
  if (!ValidationError) throw new Error('The pinned Strapi runtime does not expose errors.ValidationError.');
  const safe = errors.map((error) => {
    const segments = error.path.split('.');
    const root = segments[0];
    const safeRoot = new Set(['attributes', 'allowedValues', 'displayName', 'key', 'level', 'valueType', 'required', 'category', 'product', 'sku', 'priceAmount', 'currency', 'stock', 'name', 'status', 'documentId', 'variants']).has(root);
    const dynamic = segments.slice(1);
    const safePath = safeRoot && dynamic.length <= 1 && dynamic.every((segment) => /^[A-Za-z][A-Za-z0-9_]*$/.test(segment) && !['__proto__', 'prototype', 'constructor'].includes(segment));
    const path = safePath ? segments : [root === 'attributes' ? 'attributes' : 'definition'];
    const message = safePath ? error.message : 'The supplied catalog change conflicts with an existing definition or value.';
    return { path, message, reason: error.reason };
  });
  return new ValidationError(safe.map((error) => `${error.path.join('.')}: ${error.message}`).join('; '), { errors: safe });
}

export function issue(path: string, message: string, reason: string): CatalogErrorItem {
  return { path, message, reason };
}

/** Resolve the same actual @strapi/utils instance used by the host's core
 * error middleware, even when npm has not hoisted transitive dependencies. */
export async function projectConflictErrors(strapi: any, errors: CatalogErrorItem[]): Promise<CatalogErrorItem[]> {
  const context = strapi.requestContext?.get?.();
  const ability = context?.state?.userAbility;
  return Promise.all(errors.map(async (error) => {
    if (!error.references?.length) return error;
    if (!ability) return { ...error, message: 'A saved catalog record conflicts with this change.' };
    const readable: string[] = [];
    let hidden = false;
    for (const reference of error.references) {
      try {
        const row = await strapi.documents(reference.uid).findOne({ documentId: reference.documentId, ...(reference.status ? { status: reference.status } : {}) });
        const checker = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ability, model: reference.uid });
        if (!row || !checker.can.read(row)) { hidden = true; continue; }
        const sanitized = await checker.sanitizeOutput(row);
        if (!sanitized?.documentId || !Object.hasOwn(sanitized, reference.field)) { hidden = true; continue; }
        readable.push(`${sanitized.documentId}.${reference.field}`);
      } catch {
        hidden = true;
      }
    }
    if (!readable.length) return { ...error, message: 'A saved catalog record conflicts with this change.' };
    return { ...error, message: `Conflicting saved records: ${readable.join(', ')}.${hidden ? ' Some affected records are not visible.' : ''}` };
  }));
}

export async function createHostValidationError(appRoot: string, errors: CatalogErrorItem[], strapi?: any): Promise<Error> {
  const hostRequire = createRequire(join(appRoot, 'package.json'));
  const frameworkRequire = createRequire(hostRequire.resolve('@strapi/strapi'));
  const coreRequire = createRequire(frameworkRequire.resolve('@strapi/core'));
  const projected = await projectConflictErrors(strapi ?? strapiByRoot.get(appRoot), errors);
  return createNativeValidationError(projected, async () => coreRequire('@strapi/utils'));
}
