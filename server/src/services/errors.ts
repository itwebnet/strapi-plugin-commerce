export type CatalogErrorItem = { path: string; message: string; reason: string };

type ValidationErrorConstructor = new (message: string, details?: unknown) => Error;
type StrapiUtilsModule = { errors?: { ValidationError?: ValidationErrorConstructor } };
type ModuleLoader = (specifier: string) => Promise<StrapiUtilsModule>;

const importModule = new Function('specifier', 'return import(specifier)') as ModuleLoader;

export async function createNativeValidationError(
  errors: CatalogErrorItem[],
  loader: ModuleLoader = importModule,
): Promise<Error> {
  const utilities = await loader('@strapi/utils');
  const ValidationError = utilities.errors?.ValidationError;
  if (!ValidationError) throw new Error('The pinned Strapi runtime does not expose errors.ValidationError.');
  return new ValidationError(errors.map((error) => `${error.path}: ${error.message}`).join('; '), { errors });
}

export function issue(path: string, message: string, reason: string): CatalogErrorItem {
  return { path, message, reason };
}
