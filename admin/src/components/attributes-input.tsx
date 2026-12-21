import React, { useEffect, useState } from 'react';
import { useField, useForm, type InputProps } from '@strapi/strapi/admin';
import {
  clearMap,
  choiceToken,
  editMap,
  errorText,
  nestedErrorText,
  parseScalar,
  scalarCompatible,
  valueFromChoiceToken,
} from '../utils/attribute-editor';
import { useAttributeScope } from '../hooks/use-attribute-scope';

export function AttributesInput(props: InputProps) {
  const field = useField<Record<string, unknown>>(props.name);
  const form = useForm('Commerce attribute editor', (state) => ({
    values: state.values as Record<string, unknown>,
    disabled: state.disabled,
    isSubmitting: state.isSubmitting,
  }));
  const scope = useAttributeScope();
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});
  const malformed = field.value !== undefined && (field.value === null || typeof field.value !== 'object' || Array.isArray(field.value));
  const map: Record<string, unknown> = field.value && typeof field.value === 'object' && !Array.isArray(field.value)
    ? field.value : {};
  useEffect(() => {
    setRawInputs((old) => Object.fromEntries(Object.entries(old).filter(([key]) => Object.hasOwn(map, key) && map[key] === null)));
  }, [field.value]);
  const definitionsSignature = JSON.stringify(scope.definitions.map((definition) => [definition.documentId, definition.key, definition.valueType, definition.allowedValues]));
  useEffect(() => setRawInputs({}), [scope.identity, definitionsSignature]);

  const disabled = Boolean(props.disabled || form.disabled || form.isSubmitting || scope.disabled || !scope.complete || malformed);
  const definitions = scope.definitions;
  const write = (next: Record<string, unknown>) => field.onChange(props.name, next);
  const renderControl = (definition: (typeof definitions)[number]) => {
    const key = definition.key;
    const value = map[key];
    const present = Object.hasOwn(map, key);
    if (rawInputs[key] !== undefined) return <input disabled={disabled} type="text" value={rawInputs[key]} aria-invalid="true" onChange={(event) => {
      const raw = event.currentTarget.value;
      const parsed = parseScalar(definition.valueType, raw);
      write(editMap(map, key, parsed.valid ? parsed.value : null));
      setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([rawKey]) => rawKey !== key)) : { ...old, [key]: raw });
    }} />;

    if (Array.isArray(definition.allowedValues)) {
      const options = definition.allowedValues.filter((option): option is string | number | boolean =>
        scalarCompatible(definition.valueType, option));
      const storedIsOption = present && options.some((option) => choiceToken(option) === choiceToken(value as string | number | boolean));
      const selected = !present ? 'unset' : storedIsOption ? choiceToken(value as string | number | boolean) : 'incompatible';
      return <select disabled={disabled} value={selected} aria-invalid={present && !storedIsOption} onChange={(event) => {
        const next = valueFromChoiceToken(event.currentTarget.value, options);
        if (event.currentTarget.value === 'unset') write(clearMap(map, key));
        else if (next !== undefined || event.currentTarget.value === choiceToken('')) write(editMap(map, key, next));
      }}>
        <option value="unset">Unset</option>
        {selected === 'incompatible' && <option value="incompatible" disabled>Stored value is incompatible: {String(value)}</option>}
        {options.map((option, index) => <option key={`${choiceToken(option)}:${index}`} value={choiceToken(option)}>{String(option)}</option>)}
      </select>;
    }
    if (definition.valueType === 'boolean') {
      const selected = !present ? 'unset' : typeof value === 'boolean' ? String(value) : 'incompatible';
      return <select disabled={disabled} value={selected} aria-invalid={present && typeof value !== 'boolean'} onChange={(event) => {
        if (event.currentTarget.value === 'unset') write(clearMap(map, key));
        else write(editMap(map, key, event.currentTarget.value === 'true'));
      }}>
        <option value="unset">Unset</option>
        {selected === 'incompatible' && <option value="incompatible" disabled>Stored value is incompatible: {String(value)}</option>}
        <option value="true">true</option><option value="false">false</option>
      </select>;
    }
    const compatible = !present || scalarCompatible(definition.valueType, value);
    return <input disabled={disabled} type="text" value={value === undefined || value === null ? '' : String(value)} aria-invalid={!compatible} onChange={(event) => {
      const raw = event.currentTarget.value;
      const parsed = parseScalar(definition.valueType, raw);
      write(editMap(map, key, parsed.valid ? parsed.value : null));
      setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([rawKey]) => rawKey !== key)) : { ...old, [key]: raw });
    }} />;
  };

  return <section aria-label="Attributes editor">
    {scope.loading && <p>Loading applicable characteristics…</p>}
    {scope.message && <p role="status">{scope.message}</p>}
    {malformed && <p role="alert">Stored attributes are malformed. They were retained and cannot be edited until corrected.</p>}
    {scope.complete && definitions.length === 0 && <p>No readable characteristics are configured.</p>}
    {definitions.map((definition) => {
      const present = Object.hasOwn(map, definition.key);
      const value = map[definition.key];
      const incompatible = present && value !== null && !Array.isArray(definition.allowedValues) && !scalarCompatible(definition.valueType, value);
      const unlisted = present && value !== null && Array.isArray(definition.allowedValues) &&
        !definition.allowedValues.some((option) => scalarCompatible(definition.valueType, option) && choiceToken(option) === choiceToken(value as string | number | boolean));
      const error = nestedErrorText(field.rawError, definition.key);
      return <div key={definition.documentId}>
        <label>{definition.displayName || definition.key} {definition.required ? '(required)' : '(optional)'}
          <small> {definition.key} · {definition.valueType}</small>{renderControl(definition)}</label>
        {definition.required && !present && <small>This value is needed before publication.</small>}
        {(incompatible || unlisted) && <small role="alert">The stored value does not match the current definition. Choose a valid value or clear it.</small>}
        {error && <p role="alert">{error}</p>}
        {Array.isArray(definition.allowedValues) && definition.allowedValues.length === 0 && <small>No supplied value is accepted until the list is configured.</small>}
        <button type="button" disabled={disabled || !present} onClick={() => {
          write(clearMap(map, definition.key));
          setRawInputs((old) => Object.fromEntries(Object.entries(old).filter(([key]) => key !== definition.key)));
        }}>Clear</button>
      </div>;
    })}
    {Object.entries(map).filter(([key]) => !definitions.some((definition) => definition.key === key)).map(([key, value]) => (
      <div key={key}>
        <span>{key}: {typeof value === 'string' ? value : JSON.stringify(value)}</span>
        <span>Stored value has no readable applicable definition. Repair it explicitly or clear it.</span>
        <button type="button" disabled={disabled} onClick={() => write(clearMap(map, key))}>Clear</button>
      </div>
    ))}
    {Boolean(field.rawError) && typeof field.rawError === 'string' && <p role="alert">{errorText(field.rawError)}</p>}
  </section>;
}
