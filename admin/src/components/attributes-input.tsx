import React from 'react';
import { useField } from '@strapi/strapi/admin';
import { clearMap, choiceToken, editMap, errorText, parseScalar, valueFromChoiceToken } from '../utils/attribute-editor';
import { useAttributeScope } from '../hooks/use-attribute-scope';
import { useState, useEffect } from 'react';

export function AttributesInput(props: any) {
  const field = useField(props.name);
  const scope = useAttributeScope();
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!field.value || typeof field.value !== 'object' || Array.isArray(field.value) ||
      !Object.values(field.value).includes(null)) setRawInputs({});
  }, [field.value]);
  const malformed = field.value !== undefined && (field.value === null || typeof field.value !== 'object' || Array.isArray(field.value));
  const map: Record<string, unknown> = field.value && typeof field.value === 'object' && !Array.isArray(field.value)
    ? field.value : {};
  const disabled = Boolean(props.disabled || props.readOnly || props.submitting || scope.loading || malformed);
  const definitions = scope.definitions;
  const write = (next: Record<string, unknown>) => field.onChange(props.name, next);
  const scalarInput = (definition: typeof definitions[number]) => {
    const value = map[definition.key];
    if (Array.isArray(definition.allowedValues)) {
      const options = definition.allowedValues as (string | number | boolean)[];
      const selected = Object.hasOwn(map, definition.key) ? choiceToken(value as string | number | boolean) : 'unset';
      return <select disabled={disabled} value={selected} onChange={(event: any) => {
        const next = valueFromChoiceToken(event.target.value, options);
        write(event.target.value === 'unset' ? clearMap(map, definition.key) : editMap(map, definition.key, next));
      }}>
        <option value="unset">Unset</option>
        {options.map((option, index) => <option key={index} value={choiceToken(option)}>{String(option)}</option>)}
      </select>;
    }
    if (definition.valueType === 'boolean') return <select disabled={disabled} value={!Object.hasOwn(map, definition.key) ? 'unset' : String(value)} onChange={(event: any) => {
      write(event.target.value === 'unset' ? clearMap(map, definition.key) : editMap(map, definition.key, event.target.value === 'true'));
    }}><option value="unset">Unset</option><option value="true">true</option><option value="false">false</option></select>;
    return <input disabled={disabled} type="text" value={String(value ?? '')} onChange={(event: any) => {
      const parsed = parseScalar(definition.valueType, event.target.value);
      write(editMap(map, definition.key, parsed.valid ? parsed.value : null));
      setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([key]) => key !== definition.key)) : { ...old, [definition.key]: event.target.value });
    }} />;
  };
  return <section aria-label="Attributes editor">
    {scope.loading && <p>Loading applicable characteristics…</p>}
    {scope.message && <p role="status">{scope.message}</p>}
    {malformed && <p role="alert">Stored attributes are malformed. They were retained and cannot be edited until corrected.</p>}
    {!scope.loading && !scope.message && definitions.length === 0 && <p>No readable characteristics are configured.</p>}
    {definitions.map((definition) => <div key={definition.documentId ?? definition.key}>
      <label>{definition.displayName || definition.key} {definition.required ? '(required)' : '(optional)'}
        <small> {definition.key} · {definition.valueType}</small>{rawInputs[definition.key] !== undefined ? <input disabled={disabled} type="text" value={rawInputs[definition.key]} onChange={(event: any) => {
          const parsed = parseScalar(definition.valueType, event.target.value);
          write(editMap(map, definition.key, parsed.valid ? parsed.value : null));
          setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([key]) => key !== definition.key)) : { ...old, [definition.key]: event.target.value });
        }} /> : scalarInput(definition)}</label>
      {definition.required && !Object.hasOwn(map, definition.key) && <small>This value is needed before publication.</small>}
      {Array.isArray(definition.allowedValues) && definition.allowedValues.length === 0 && <small>No supplied value is accepted until the list is configured.</small>}
      <button type="button" disabled={disabled || !Object.hasOwn(map, definition.key)} onClick={() => write(clearMap(map, definition.key))}>Clear</button>
    </div>)}
    {Object.entries(map).filter(([key]) => !definitions.some((definition) => definition.key === key)).map(([key, value]) => <div key={key}>
      <span>{key}: {typeof value === 'string' ? value : JSON.stringify(value)}</span>
      <span>Stored value has no readable applicable definition. Repair it explicitly or clear it.</span>
      <button type="button" disabled={disabled} onClick={() => write(clearMap(map, key))}>Clear</button>
    </div>)}
    {field.rawError && <p role="alert">{errorText(field.rawError)}</p>}
  </section>;
}
