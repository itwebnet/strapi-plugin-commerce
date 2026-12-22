import React, { useCallback, useEffect, useState } from 'react';
import { Combobox, ComboboxOption, Field, Typography } from '@strapi/design-system';
import { unstable_useContentManagerContext, useFetchClient, useField, useForm, type InputProps } from '@strapi/strapi/admin';
import { errorText } from '../utils/attribute-editor';
import { buildCategoryParentOptions, isCategoryParentTree, type CategoryParentOption } from '../utils/category-parent-options';

type OptionsState =
  | { status: 'loading' }
  | { status: 'ready'; options: CategoryParentOption[] }
  | { status: 'unavailable' };

export function CategoryParentSelector(props: InputProps) {
  const [surface, setSurface] = useState<'pending' | 'page' | 'dialog'>('pending');
  const identifySurface = useCallback((element: HTMLDivElement | null) => {
    if (element) setSurface(element.closest('[role="dialog"], [aria-modal="true"]') ? 'dialog' : 'page');
  }, []);
  return <div ref={identifySurface}>
    {surface === 'dialog' && <Typography textColor="neutral600" role="status">Open this category on its own page to select a parent. Existing value is retained.</Typography>}
    {surface === 'page' && <PageCategoryParentSelector {...props} />}
  </div>;
}

function PageCategoryParentSelector(props: InputProps) {
  const field = useField<unknown>(props.name);
  const form = useForm('Commerce category parent selector', (state) => ({
    disabled: state.disabled,
    isSubmitting: state.isSubmitting,
  }));
  const context = unstable_useContentManagerContext();
  const { get } = useFetchClient();
  const identity = JSON.stringify([context.model, context.id ?? null, context.isCreatingEntry]);
  const [loaded, setLoaded] = useState<{ identity: string; state: OptionsState }>({ identity: '', state: { status: 'loading' } });
  const optionsState: OptionsState = loaded.identity === identity ? loaded.state : { status: 'loading' };
  const currentValueIsValid = field.value === undefined || field.value === null || typeof field.value === 'string';

  useEffect(() => {
    let active = true;
    setLoaded({ identity, state: { status: 'loading' } });
    const load = async () => {
      try {
        if (context.model !== 'plugin::commerce.category' || (!context.isCreatingEntry && !context.id)) {
          throw new Error('unavailable');
        }
        const response: any = await get('/commerce/category-tree');
        const tree: unknown = response?.data?.data;
        if (!isCategoryParentTree(tree)) throw new Error('unavailable');
        const result = buildCategoryParentOptions(tree, context.isCreatingEntry ? undefined : context.id);
        if (!context.isCreatingEntry && !result.hasExcludedCategory) throw new Error('unavailable');
        if (active) setLoaded({ identity, state: { status: 'ready', options: result.options } });
      } catch {
        if (active) setLoaded({ identity, state: { status: 'unavailable' } });
      }
    };
    void load();
    return () => { active = false; };
  }, [get, identity, context.model, context.id, context.isCreatingEntry]);

  const selectedOption = typeof field.value === 'string' && optionsState.status === 'ready'
    ? optionsState.options.find((option) => option.documentId === field.value)
    : undefined;
  const currentParentIsResolved = field.value === undefined || field.value === null || selectedOption !== undefined;
  const available = optionsState.status === 'ready' && currentParentIsResolved && currentValueIsValid;
  const disabled = !available || Boolean(props.disabled || form.disabled || form.isSubmitting);
  const unavailable = optionsState.status === 'unavailable' || (optionsState.status === 'ready' && !currentParentIsResolved) || !currentValueIsValid;

  return <Field.Root name={props.name} error={field.rawError ? errorText(field.rawError) : undefined}>
    <Field.Label>{props.label || 'Parent category'}</Field.Label>
    {optionsState.status === 'loading' && <Typography textColor="neutral600" role="status">Loading parent categories… Existing value is retained.</Typography>}
    {unavailable && <Typography textColor="neutral600" role="status">Parent categories are unavailable. The existing value is retained.</Typography>}
    {optionsState.status === 'ready' && <Combobox
      aria-label="Parent category"
      disabled={disabled}
      loading={false}
      autocomplete={{ type: 'list', filter: 'contains' }}
      value={typeof field.value === 'string' && selectedOption ? field.value : ''}
      clearLabel="Clear parent category"
      noOptionsMessage={() => 'No parent categories match this search.'}
      onChange={(value) => {
        if (disabled || !optionsState.options.some((option) => option.documentId === value)) return;
        field.onChange(props.name, value);
      }}
      onClear={() => {
        if (!disabled) field.onChange(props.name, null);
      }}
    >
      {optionsState.options.map((option) => <ComboboxOption key={option.documentId} value={option.documentId} textValue={option.label}>
        {option.label}
      </ComboboxOption>)}
    </Combobox>}
    <Field.Error />
  </Field.Root>;
}
