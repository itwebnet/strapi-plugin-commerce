import { useEffect, useMemo, useRef, useState } from 'react';
import { unstable_useContentManagerContext, useFetchClient, useForm } from '@strapi/strapi/admin';
import {
  candidateRelation,
  AttributeScopeGate,
  loadAllAttributeDefinitions,
  relationId,
  verifiedCategoryId,
  verifiedProductCategoryId,
  type AttributeDefinition,
  type AttributeLevel,
} from '../utils/attribute-scope';

type Entry = Record<string, unknown>;
type ScopeState = { key: string; definitions: AttributeDefinition[]; complete: boolean; message?: string };

function entryData(response: unknown): Entry | undefined {
  if (!response || typeof response !== 'object' || Array.isArray(response)) return undefined;
  const data = (response as Entry).data;
  return data && typeof data === 'object' && !Array.isArray(data) ? data as Entry : undefined;
}

function contentManagerUrl(uid: string, documentId: string): string {
  return `/content-manager/collection-types/${uid}/${encodeURIComponent(documentId)}?status=draft`;
}

export function useAttributeScope() {
  const context = unstable_useContentManagerContext();
  const { get } = useFetchClient();
  const form = useForm('Commerce attributes scope', (state) => ({
    values: state.values as Record<string, unknown>,
    errors: state.errors as Record<string, unknown>,
    disabled: state.disabled,
  }));
  const gate = useRef(new AttributeScopeGate());
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [state, setState] = useState<ScopeState>({ key: '', definitions: [], complete: false });
  const model = context.model;
  const documentId = context.id;
  const level: AttributeLevel | undefined = model === 'plugin::commerce.category' ? 'category'
    : model === 'plugin::commerce.product' ? 'product'
      : model === 'plugin::commerce.variant' ? 'variant' : undefined;
  const relationField = level === 'product' ? 'category' : level === 'variant' ? 'product' : undefined;
  const relationValue = relationField ? form.values[relationField] : undefined;
  const relationSignature = JSON.stringify(relationValue ?? null);
  const relevantError = relationField ? form.errors[relationField] : undefined;
  const attributesError = JSON.stringify(form.errors.attributes ?? null);
  const key = `${level ?? 'unsupported'}:${documentId ?? 'new'}:${relationSignature}`;

  useEffect(() => {
    const ticket = gate.current.begin(key);
    let active = true;
    const currentKey = key;
    const fail = (message: string) => {
      if (active && gate.current.isCurrent(ticket, currentKey)) setState({ key: currentKey, definitions: [], complete: false, message });
    };
    const load = async () => {
      if (!level) return fail('This Content Manager model has no catalog characteristic scope.');
      try {
        let categoryId: string | undefined;
        if (level === 'category') {
          if (!documentId) return fail('Save the category draft before loading its characteristics.');
          const response = await get(contentManagerUrl('plugin::commerce.category', documentId));
          categoryId = verifiedCategoryId(response, documentId);
        } else {
          let savedRelation: unknown;
          if (documentId) {
            const uid = level === 'product' ? 'plugin::commerce.product' : 'plugin::commerce.variant';
            const response = await get(contentManagerUrl(uid, documentId));
            const saved = entryData(response);
            if (saved?.documentId !== documentId) return fail('The saved catalog draft could not be verified.');
            savedRelation = saved[relationField!];
          }
          const parentId = candidateRelation(savedRelation, relationValue);
          if (!parentId) return fail('Select one readable parent to load applicable characteristics.');
          if (level === 'product') {
            const response = await get(contentManagerUrl('plugin::commerce.category', parentId));
            categoryId = verifiedCategoryId(response, parentId);
          } else {
            const response = await get(contentManagerUrl('plugin::commerce.product', parentId));
            const productCategoryId = verifiedProductCategoryId(response, parentId);
            if (productCategoryId) {
              const category = await get(contentManagerUrl('plugin::commerce.category', productCategoryId));
              categoryId = verifiedCategoryId(category, productCategoryId);
            }
          }
        }
        if (!categoryId) return fail('The selected parent category is not readable or its identity could not be verified.');
        const pageResult = await loadAllAttributeDefinitions(async (page) => get(
          '/content-manager/collection-types/plugin::commerce.attribute-definition',
          { params: {
            'filters[category][documentId][$eq]': categoryId,
            'filters[level][$eq]': level,
            'pagination[page]': page,
            'pagination[pageSize]': 100,
          } },
        ), categoryId, level);
        if (!pageResult.complete) return fail('Applicable characteristics could not be completely verified with current permissions. Existing values are retained.');
        if (active && gate.current.isCurrent(ticket, currentKey)) setState({ key: currentKey, definitions: pageResult.definitions, complete: true });
      } catch {
        fail('Applicable characteristics could not be read with current permissions. Existing values are retained.');
      }
    };
    void load();
    return () => { active = false; };
  }, [get, key, level, documentId, relationSignature, relevantError, attributesError, refreshVersion]);

  const refresh = () => setRefreshVersion((version) => version + 1);
  const current = gate.current.matches(state.key, key) && state.complete;
  return useMemo(() => ({
    identity: key,
    definitions: current ? state.definitions : [],
    loading: state.key !== key || (!current && !state.message),
    complete: current,
    disabled: form.disabled,
    message: gate.current.matches(state.key, key) ? state.message : undefined,
    refresh,
  }), [current, state, key, form.disabled]);
}
