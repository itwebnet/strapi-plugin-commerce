export type AttributeScalar = string | number | boolean;
export type AttributeKind = 'string' | 'integer' | 'number' | 'boolean';
export type ParseResult = { valid: true; value: AttributeScalar } | { valid: false };

export function parseScalar(type: AttributeKind, raw: string): ParseResult {
  if (type === 'string') return { valid: true, value: raw };
  if (type === 'boolean') return raw === 'true' ? { valid: true, value: true } : raw === 'false' ? { valid: true, value: false } : { valid: false };
  if (!raw.trim() || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw.trim())) return { valid: false };
  const value = Number(raw);
  if (!Number.isFinite(value) || (type === 'integer' && !Number.isSafeInteger(value))) return { valid: false };
  return { valid: true, value };
}

export function choiceToken(value: AttributeScalar): string {
  return `choice:${JSON.stringify(value)}`;
}

export function valueFromChoiceToken(token: string, values: AttributeScalar[]): AttributeScalar | undefined {
  if (token === 'unset') return undefined;
  return values.find((value) => choiceToken(value) === token);
}

export function editMap(map: Record<string, unknown>, key: string, value: unknown): Record<string, unknown> {
  return { ...map, [key]: value };
}

export function clearMap(map: Record<string, unknown>, key: string): Record<string, unknown> {
  const next = { ...map };
  delete next[key];
  return next;
}

export function pendingInvalidMapValue(map: Record<string, unknown>, key: string): Record<string, unknown> {
  return editMap(map, key, null);
}

export function pendingInvalidListValue(values: unknown[], index: number): unknown[] {
  return values.map((value, position) => position === index ? null : value);
}

export function errorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (Array.isArray(error)) return error.map(errorText).filter(Boolean).join('; ');
  if (!error || typeof error !== 'object') return '';
  const record = error as Record<string, unknown>;
  if (typeof record.message === 'string') return record.message;
  return Object.values(record).map(errorText).filter(Boolean).join('; ');
}

export type ParentScope = { categoryId?: string; level: 'category' | 'product' | 'variant' };
export type NativeRelation = { documentId?: string; id?: string | number };

export function relationDocumentId(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const relation = value as NativeRelation;
  return typeof relation.documentId === 'string' && relation.documentId ? relation.documentId : undefined;
}

export function verifiedCategoryScope(level: ParentScope['level'], categoryId: string | undefined,
  expectedDocumentId: string, readable: { documentId: string; categoryId?: string } | undefined): ParentScope | undefined {
  if (level === 'category') return expectedDocumentId ? { level, categoryId: expectedDocumentId } : undefined;
  if (!categoryId || !readable || readable.documentId !== expectedDocumentId || readable.categoryId !== categoryId) return undefined;
  return { level, categoryId };
}
