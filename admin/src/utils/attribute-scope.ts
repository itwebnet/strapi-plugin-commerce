export type AttributeLevel = 'category' | 'product' | 'variant';
export type RelationDelta = {
  connect?: unknown | unknown[];
  disconnect?: unknown | unknown[];
  set?: unknown | unknown[];
};
export type AttributeDefinition = {
  documentId: string;
  categoryId: string;
  key: string;
  level: AttributeLevel;
  valueType: 'string' | 'integer' | 'number' | 'boolean';
  required: boolean;
  displayName?: string | null;
  allowedValues: unknown;
};
export type ScopeResult = { definitions: AttributeDefinition[]; complete: boolean };
export type ScopeTicket = { key: string; generation: number };
export type NativeGet = (url: string, options?: { params?: Record<string, string | number> }) => Promise<unknown>;
export type ScopeRequest = {
  get: NativeGet;
  model: string;
  documentId?: string;
  isCreatingEntry: boolean;
  relationValue?: unknown;
};

export class AttributeScopeGate {
  private generation = 0;

  begin(key: string): ScopeTicket {
    this.generation += 1;
    return { key, generation: this.generation };
  }

  isCurrent(ticket: ScopeTicket, key: string): boolean {
    return ticket.key === key && ticket.generation === this.generation;
  }

  matches(stateKey: string, key: string): boolean {
    return stateKey === key;
  }
}

export function relationId(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.documentId === 'string' && record.documentId.length > 0) return record.documentId;
  const apiData = record.apiData;
  if (apiData && typeof apiData === 'object' && !Array.isArray(apiData)) {
    const documentId = (apiData as Record<string, unknown>).documentId;
    if (typeof documentId === 'string' && documentId.length > 0) return documentId;
  }
  return undefined;
}

function relationIds(value: unknown): string[] | undefined {
  const values = Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
  const ids = values.map(relationId);
  return ids.some((id) => !id) ? undefined : ids as string[];
}

/** Resolve a Content Manager relation command over its saved logical relation. */
export function candidateRelation(savedValue: unknown, formValue: unknown): string | undefined {
  const saved = relationId(savedValue);
  if (formValue === undefined) return saved;
  if (formValue === null) return undefined;
  if (!formValue || typeof formValue !== 'object' || Array.isArray(formValue)) return relationId(formValue);
  const command = formValue as RelationDelta & Record<string, unknown>;
  if (!('connect' in command || 'disconnect' in command || 'set' in command)) return relationId(command);
  if (command.set !== undefined) {
    if (command.connect !== undefined || command.disconnect !== undefined) return undefined;
    const set = relationIds(command.set);
    return set?.length === 1 ? set[0] : undefined;
  }
  const connects = relationIds(command.connect);
  const disconnects = relationIds(command.disconnect);
  if (!connects || !disconnects || connects.length > 1 || disconnects.length > 1) return undefined;
  if (disconnects.length && disconnects[0] !== saved) return undefined;
  if (connects.length && disconnects.length && connects[0] === disconnects[0]) return undefined;
  return connects[0] ?? (disconnects.length ? undefined : saved);
}

function responseBody(response: unknown): Record<string, unknown> | undefined {
  if (!response || typeof response !== 'object' || Array.isArray(response)) return undefined;
  const data = (response as Record<string, unknown>).data;
  return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : undefined;
}

function unwrapEntry(response: unknown): Record<string, unknown> | undefined {
  const body = responseBody(response);
  if (!body) return undefined;
  const data = body.data;
  return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : undefined;
}

export function verifiedCategoryId(response: unknown, expectedDocumentId: string): string | undefined {
  const entry = unwrapEntry(response);
  return entry?.documentId === expectedDocumentId ? expectedDocumentId : undefined;
}

export function verifiedProductCategoryId(response: unknown, expectedDocumentId: string): string | undefined {
  const entry = unwrapEntry(response);
  if (entry?.documentId !== expectedDocumentId) return undefined;
  return relationId(entry.category);
}

function relationResultId(response: unknown): string | undefined {
  const body = responseBody(response);
  const results = body?.results;
  if (!Array.isArray(results) || results.length > 1) return undefined;
  return results.length === 0 ? undefined : relationId(results[0]);
}

async function savedRelation(get: NativeGet, uid: string, documentId: string, field: string): Promise<{ ok: boolean; documentId?: string }> {
  const response = await get(`/content-manager/relations/${uid}/${encodeURIComponent(documentId)}/${field}`, {
    params: { status: 'draft', page: 1, pageSize: 10 },
  });
  const body = responseBody(response);
  if (!body || !Array.isArray(body.results)) return { ok: false };
  if (body.results.length > 1) return { ok: false };
  if (body.results.length === 0) return { ok: true };
  const relatedDocumentId = relationResultId(response);
  return relatedDocumentId ? { ok: true, documentId: relatedDocumentId } : { ok: false };
}

async function readableDraft(get: NativeGet, uid: string, documentId: string): Promise<Record<string, unknown> | undefined> {
  const response = await get(`/content-manager/collection-types/${uid}/${encodeURIComponent(documentId)}?status=draft`);
  const entry = unwrapEntry(response);
  return entry?.documentId === documentId ? entry : undefined;
}

/** Execute the same native scope orchestration used by the admin hook. */
export async function resolveAttributeScope(request: ScopeRequest): Promise<ScopeResult> {
  const level: AttributeLevel | undefined = request.model === 'plugin::commerce.category' ? 'category'
    : request.model === 'plugin::commerce.product' ? 'product'
      : request.model === 'plugin::commerce.variant' ? 'variant' : undefined;
  if (!level) return { definitions: [], complete: false };

  let categoryId: string | undefined;
  if (level === 'category') {
    if (request.isCreatingEntry || !request.documentId) return { definitions: [], complete: false };
    const category = await readableDraft(request.get, request.model, request.documentId);
    if (category) categoryId = request.documentId;
  } else {
    const relationField = level === 'product' ? 'category' : 'product';
    let saved: { ok: boolean; documentId?: string } = { ok: true };
    if (!request.isCreatingEntry && request.documentId) {
      saved = await savedRelation(request.get, request.model, request.documentId, relationField);
      if (!saved.ok) return { definitions: [], complete: false };
    }
    const parentId = candidateRelation(saved.documentId ? { documentId: saved.documentId } : undefined, request.relationValue);
    if (!parentId) return { definitions: [], complete: false };

    if (level === 'product') {
      const category = await readableDraft(request.get, 'plugin::commerce.category', parentId);
      if (category) categoryId = parentId;
    } else {
      const product = await readableDraft(request.get, 'plugin::commerce.product', parentId);
      if (product) {
        const categoryRelation = await savedRelation(request.get, 'plugin::commerce.product', parentId, 'category');
        if (categoryRelation.ok && categoryRelation.documentId) {
          const category = await readableDraft(request.get, 'plugin::commerce.category', categoryRelation.documentId);
          if (category) categoryId = categoryRelation.documentId;
        }
      }
    }
  }

  if (!categoryId) return { definitions: [], complete: false };
  return loadAllAttributeDefinitions((page) => request.get(
    '/content-manager/collection-types/plugin::commerce.attribute-definition',
    { params: {
      'filters[category][documentId][$eq]': categoryId!,
      'filters[level][$eq]': level,
      'pagination[page]': page,
      'pagination[pageSize]': 100,
    } },
  ), categoryId, level);
}

export function definitionFromContentManagerRow(row: unknown, categoryId: string, level: AttributeLevel): AttributeDefinition | undefined {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return undefined;
  const raw = row as Record<string, unknown>;
  const attributes = raw.attributes;
  const item = attributes && typeof attributes === 'object' && !Array.isArray(attributes)
    ? { ...raw, ...(attributes as Record<string, unknown>) }
    : raw;
  const valueTypes = new Set(['string', 'integer', 'number', 'boolean']);
  const id = item.documentId;
  if (typeof id !== 'string' || !id || relationId(item.category) !== categoryId || item.level !== level ||
    typeof item.key !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(item.key) ||
    typeof item.valueType !== 'string' || !valueTypes.has(item.valueType) || typeof item.required !== 'boolean' ||
    !Object.hasOwn(item, 'allowedValues') ||
    (item.displayName !== undefined && item.displayName !== null && typeof item.displayName !== 'string')) return undefined;
  if (item.allowedValues !== null) {
    if (!Array.isArray(item.allowedValues)) return undefined;
    const compatible = (value: unknown) => item.valueType === 'string' ? typeof value === 'string'
      : item.valueType === 'boolean' ? typeof value === 'boolean'
        : item.valueType === 'integer' ? typeof value === 'number' && Number.isSafeInteger(value)
          : typeof value === 'number' && Number.isFinite(value);
    if (!item.allowedValues.every(compatible)) return undefined;
  }
  return {
    documentId: id,
    categoryId,
    key: item.key,
    level,
    valueType: item.valueType as AttributeDefinition['valueType'],
    required: item.required,
    displayName: item.displayName as string | null | undefined,
    allowedValues: item.allowedValues,
  };
}

/** Follow native pageCount metadata to completion; reject incomplete/ambiguous responses. */
export async function loadAllAttributeDefinitions(
  getPage: (page: number) => Promise<unknown>,
  categoryId: string,
  level: AttributeLevel,
): Promise<ScopeResult> {
  const found: AttributeDefinition[] = [];
  const seen = new Set<string>();
  let page = 1;
  let pageCount: number | undefined;
  while (pageCount === undefined || page <= pageCount) {
    const response = await getPage(page);
    const top = response && typeof response === 'object' ? response as Record<string, unknown> : undefined;
    const data = top?.data && typeof top.data === 'object' ? top.data as Record<string, unknown> : undefined;
    const rows = data?.results;
    const pagination = data?.pagination;
    if (!Array.isArray(rows) || !pagination || typeof pagination !== 'object') return { definitions: [], complete: false };
    const count = (pagination as Record<string, unknown>).pageCount;
    const returnedPage = (pagination as Record<string, unknown>).page;
    if (!Number.isSafeInteger(count) || (count as number) < 0 || !Number.isSafeInteger(returnedPage) || returnedPage !== page) {
      return { definitions: [], complete: false };
    }
    if (pageCount !== undefined && pageCount !== count) return { definitions: [], complete: false };
    pageCount = count as number;
    for (const row of rows) {
      const definition = definitionFromContentManagerRow(row, categoryId, level);
      if (!definition || seen.has(definition.documentId)) return { definitions: [], complete: false };
      seen.add(definition.documentId);
      found.push(definition);
    }
    if (page >= pageCount) break;
    page += 1;
  }
  return { definitions: found, complete: true };
}
