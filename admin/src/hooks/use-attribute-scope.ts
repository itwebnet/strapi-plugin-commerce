import { useEffect, useRef, useState } from 'react';
import { unstable_useContentManagerContext, useFetchClient } from '@strapi/strapi/admin';

export type AdminDefinition = { documentId?: string; categoryId: string; key: string; level: 'category' | 'product' | 'variant'; valueType: 'string' | 'integer' | 'number' | 'boolean'; required: boolean; displayName?: string | null; allowedValues?: unknown };

export function useAttributeScope() {
  const context = unstable_useContentManagerContext();
  const { get } = useFetchClient();
  const generation = useRef(0);
  const [state, setState] = useState<{ definitions: AdminDefinition[]; loading: boolean; message?: string }>({ definitions: [], loading: true });
  const model = context.model ?? context.slug;
  const documentId = context.documentId;
  const values = context.form?.values ?? context.modifiedData ?? {};
  const formErrors = context.form?.errors;

  useEffect(() => {
    const requestId = ++generation.current;
    let active = true;
    const load = async () => {
      setState((old) => ({ ...old, loading: true, message: undefined }));
      try {
        let level: AdminDefinition['level'];
        let categoryId: string | undefined;
        if (String(model).includes('category')) {
          level = 'category'; categoryId = documentId;
        } else if (String(model).includes('product')) {
          level = 'product';
          const target = values.category?.connect?.[0] ?? values.category;
          const parentId = target?.documentId;
          if (parentId) {
            const response = await get(`/content-manager/collection-types/plugin::commerce.category/${parentId}`);
            if (response.data?.documentId === parentId) categoryId = parentId;
          }
        } else if (String(model).includes('variant')) {
          level = 'variant';
          const target = values.product?.connect?.[0] ?? values.product;
          const productId = target?.documentId;
          if (productId) {
            const response = await get(`/content-manager/collection-types/plugin::commerce.product/${productId}`);
            if (response.data?.documentId === productId) {
              const parent = response.data.category?.documentId;
              if (parent) {
                const category = await get(`/content-manager/collection-types/plugin::commerce.category/${parent}`);
                if (category.data?.documentId === parent) categoryId = parent;
              }
            }
          }
        } else return;
        if (!categoryId) {
          if (active && generation.current === requestId) setState({ definitions: [], loading: false, message: 'Select a readable parent to load applicable characteristics.' });
          return;
        }
        const found: AdminDefinition[] = [];
        for (let page = 1; page <= 100; page++) {
            const response: any = await get('/content-manager/collection-types/plugin::commerce.attribute-definition', { params: {
            'filters[category][documentId][$eq]': categoryId, 'filters[level][$eq]': level,
            'pagination[page]': page, 'pagination[pageSize]': 100,
          } });
          const rows: any[] = response.data?.results ?? response.data?.data ?? [];
          for (const row of rows as any[]) {
            const item: any = row.attributes ? { documentId: row.documentId, ...row.attributes } : row;
            if (item.category?.documentId !== categoryId || item.level !== level ||
              typeof item.key !== 'string' || typeof item.valueType !== 'string' || typeof item.required !== 'boolean' ||
              !Object.hasOwn(item, 'allowedValues')) continue;
            found.push({ documentId: item.documentId, categoryId, key: item.key, level, valueType: item.valueType,
              required: item.required, displayName: item.displayName, allowedValues: item.allowedValues });
          }
          if (!response.data?.pagination?.pageCount || page >= response.data.pagination.pageCount || rows.length === 0) break;
        }
        if (active && generation.current === requestId) setState({ definitions: found, loading: false });
      } catch {
        if (active && generation.current === requestId) setState({ definitions: [], loading: false, message: 'Characteristics could not be read with current permissions. Existing values are retained.' });
      }
    };
    void load();
    return () => { active = false; };
  }, [get, model, documentId, values, formErrors]);

  return state;
}
