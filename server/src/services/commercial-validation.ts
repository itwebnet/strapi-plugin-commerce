import iso4217 from '../data/iso-4217.json';
import { issue, type CatalogErrorItem } from './errors';

export const PRICE_PATTERN = /^(0|[1-9][0-9]*)(\.[0-9]+)?$/;
export const SKU_PATTERN = /^\S(?:[\s\S]*\S)?$/;
const currencyCodes = new Set(iso4217.codes);

export function validatePriceAmount(value: unknown): CatalogErrorItem[] {
  if (value === undefined || value === null) return [];
  return typeof value === 'string' && PRICE_PATTERN.test(value)
    ? [] : [issue('priceAmount', 'Must be a nonnegative plain decimal string.', 'INVALID_PRICE')];
}

export function validateCurrency(value: unknown): CatalogErrorItem[] {
  if (value === undefined || value === null) return [];
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value) && currencyCodes.has(value)
    ? [] : [issue('currency', 'Must be a current ISO 4217 alphabetic currency/funds code.', 'INVALID_CURRENCY')];
}

export function validateStock(value: unknown): CatalogErrorItem[] {
  if (value === undefined || value === null) return [];
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2147483647
    ? [] : [issue('stock', 'Must be an integer from 0 through 2147483647.', 'INVALID_STOCK')];
}

export function validateSku(value: unknown): CatalogErrorItem[] {
  if (value === undefined || value === null) return [];
  return typeof value === 'string' && value.length > 0 && SKU_PATTERN.test(value)
    ? [] : [issue('sku', 'Must be nonempty and have no surrounding whitespace.', 'SKU_CONFLICT')];
}

export function validateCommercial(values: Record<string, unknown>, complete: boolean): CatalogErrorItem[] {
  const errors = [...validateSku(values.sku), ...validatePriceAmount(values.priceAmount),
    ...validateCurrency(values.currency), ...validateStock(values.stock)];
  const hasAmount = values.priceAmount !== undefined && values.priceAmount !== null;
  const hasCurrency = values.currency !== undefined && values.currency !== null;
  if (hasAmount !== hasCurrency) errors.push(issue('priceAmount', 'Amount and currency must be supplied or cleared together.', 'INVALID_PRICE'));
  if (complete) {
    for (const key of ['sku', 'priceAmount', 'currency', 'stock']) {
      if (values[key] === undefined || values[key] === null) errors.push(issue(key, 'Required for publication.', 'INCOMPLETE_PUBLICATION'));
    }
  }
  return errors;
}

export function isCurrencyCode(value: string): boolean { return currencyCodes.has(value); }
