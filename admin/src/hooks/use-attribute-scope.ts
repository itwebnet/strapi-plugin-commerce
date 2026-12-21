import { useEffect, useMemo, useRef, useState } from 'react';
import { unstable_useContentManagerContext, useFetchClient, useForm } from '@strapi/strapi/admin';
import {
  AttributeScopeGate,
  resolveAttributeScope,
  type AttributeDefinition,
  type AttributeLevel,
} from '../utils/attribute-scope';

type ScopeState = { key: string; definitions: AttributeDefinition[]; complete: boolean; message?: string };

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
  const isCreatingEntry = context.isCreatingEntry;
  const level: AttributeLevel | undefined = model === 'plugin::commerce.category' ? 'category'
    : model === 'plugin::commerce.product' ? 'product'
      : model === 'plugin::commerce.variant' ? 'variant' : undefined;
  const relationField = level === 'product' ? 'category' : level === 'variant' ? 'product' : undefined;
  const relationValue = relationField ? form.values[relationField] : undefined;
  const relationSignature = JSON.stringify(relationValue ?? null);
  const errorsSignature = JSON.stringify({ relation: relationField ? form.errors[relationField] ?? null : null, attributes: form.errors.attributes ?? null });
  const key = JSON.stringify([level ?? 'unsupported', documentId ?? null, isCreatingEntry, relationSignature, errorsSignature, refreshVersion]);

  useEffect(() => {
    const ticket = gate.current.begin(key);
    let active = true;
    const currentKey = key;
    const fail = (message: string) => {
      if (active && gate.current.isCurrent(ticket, currentKey)) setState({ key: currentKey, definitions: [], complete: false, message });
    };
    const load = async () => {
      try {
        const result = await resolveAttributeScope({
          get,
          model,
          documentId,
          isCreatingEntry,
          relationValue,
        });
        if (!result.complete) return fail('Applicable characteristics could not be completely verified with current permissions or relation state. Existing values are retained.');
        if (active && gate.current.isCurrent(ticket, currentKey)) setState({ key: currentKey, definitions: result.definitions, complete: true });
      } catch {
        fail('Applicable characteristics could not be read with current permissions. Existing values are retained.');
      }
    };
    void load();
    return () => { active = false; };
  }, [get, key, model, documentId, isCreatingEntry, relationValue]);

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
