import { createRequire } from 'node:module';
import { join } from 'node:path';

export type CatalogErrorItem = { path: string; message: string; reason: string };

type ValidationErrorConstructor = new (message: string, details?: unknown) => Error;
type StrapiUtilsModule = { errors?: { ValidationError?: ValidationErrorConstructor } };
type ModuleLoader = (specifier: string) => Promise<StrapiUtilsModule>;

export async function createNativeValidationError(
  errors: CatalogErrorItem[],
  loader: ModuleLoader,
): Promise<Error> {
  const utilities = await loader('@strapi/utils');
  const ValidationError = utilities.errors?.ValidationError;
  if (!ValidationError) throw new Error('The pinned Strapi runtime does not expose errors.ValidationError.');
  return new ValidationError(errors.map((error) => `${error.path}: ${error.message}`).join('; '), { errors });
}

export function issue(path: string, message: string, reason: string): CatalogErrorItem {
  return { path, message, reason };
}

/** Resolve the same actual @strapi/utils instance used by the host's core
 * error middleware, even when npm has not hoisted transitive dependencies. */
export function createHostValidationError(appRoot: string, errors: CatalogErrorItem[]): Promise<Error> {
  const hostRequire = createRequire(join(appRoot, 'package.json'));
  const frameworkRequire = createRequire(hostRequire.resolve('@strapi/strapi'));
  const coreRequire = createRequire(frameworkRequire.resolve('@strapi/core'));
  return createNativeValidationError(errors, async () => coreRequire('@strapi/utils'));
}
