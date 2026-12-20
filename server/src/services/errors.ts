export type CatalogErrorItem = { path: string; message: string; reason: string };

export class CatalogValidationError extends Error {
  readonly details: { errors: CatalogErrorItem[] };
  readonly status = 400;

  constructor(errors: CatalogErrorItem[]) {
    super(errors.map((error) => `${error.path}: ${error.message}`).join('; '));
    this.name = 'ValidationError';
    this.details = { errors };
  }
}

export function fail(errors: CatalogErrorItem[]): never {
  throw new CatalogValidationError(errors);
}

export function issue(path: string, message: string, reason: string): CatalogErrorItem {
  return { path, message, reason };
}
