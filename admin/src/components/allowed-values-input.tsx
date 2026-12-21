import React, { useEffect, useState } from 'react';
import { useField, useForm, type InputProps } from '@strapi/strapi/admin';
import { errorText, parseScalar, removeListItem, removeRawListInput, type AttributeKind } from '../utils/attribute-editor';

const attributeKinds = new Set<AttributeKind>(['string', 'integer', 'number', 'boolean']);

export function AllowedValuesInput(props: InputProps) {
  const field = useField<unknown[] | null>(props.name);
  const form = useForm('Commerce allowed values editor', (state) => ({
    values: state.values as Record<string, unknown>,
    disabled: state.disabled,
    isSubmitting: state.isSubmitting,
  }));
  const rawType = form.values.valueType;
  const type = typeof rawType === 'string' && attributeKinds.has(rawType as AttributeKind) ? rawType as AttributeKind : undefined;
  const [rawInputs, setRawInputs] = useState<Record<number, string>>({});
  const values = Array.isArray(field.value) ? field.value : null;
  const malformed = field.value !== undefined && field.value !== null && !Array.isArray(field.value);
  useEffect(() => {
    setRawInputs((old) => Object.fromEntries(Object.entries(old).filter(([rawIndex]) => {
      const index = Number(rawIndex);
      return values?.[index] === null;
    })));
  }, [field.value]);
  useEffect(() => setRawInputs({}), [type]);
  const disabled = Boolean(props.disabled || form.disabled || form.isSubmitting || !type || malformed);
  const setValues = (next: unknown[] | null) => field.onChange(props.name, next);
  const add = () => {
    if (!type) return;
    setValues([...(values ?? []), type === 'boolean' ? false : type === 'string' ? '' : 0]);
  };
  const update = (index: number, raw: string) => {
    if (!type) return;
    const parsed = parseScalar(type, raw);
    const next = [...(values ?? [])];
    next[index] = parsed.valid ? parsed.value : null;
    setValues(next);
    setRawInputs((old) => parsed.valid
      ? Object.fromEntries(Object.entries(old).filter(([key]) => Number(key) !== index))
      : { ...old, [index]: raw });
  };
  return <div>
    {!type && <p role="alert">Select a supported live value type before configuring allowed values.</p>}
    {malformed && <p role="alert">The stored allowed-value list is malformed and was retained.</p>}
    <label><input type="checkbox" disabled={disabled} checked={values !== null}
      onChange={(event) => {
        setValues(event.currentTarget.checked ? [] : null);
        setRawInputs({});
      }} /> Configure allowed values</label>
    {values !== null && type && <div>
      {values.map((value, index) => {
        const invalid = value === null || (type === 'string' ? typeof value !== 'string'
          : type === 'boolean' ? typeof value !== 'boolean'
            : typeof value !== 'number' || (type === 'integer' && !Number.isSafeInteger(value)) || (type === 'number' && !Number.isFinite(value)));
        return <div key={index}>
          {type === 'boolean' ? <select disabled={disabled} value={typeof value === 'boolean' ? String(value) : 'invalid'} aria-invalid={invalid} onChange={(event) => {
            if (event.currentTarget.value !== 'invalid') update(index, event.currentTarget.value);
          }}>
            {invalid && <option value="invalid" disabled>Invalid stored value: {String(rawInputs[index] ?? value)}</option>}
            <option value="true">true</option><option value="false">false</option>
          </select> : <input disabled={disabled} type="text" aria-invalid={invalid} value={rawInputs[index] ?? (value === null ? '' : String(value))} onChange={(event) => update(index, event.currentTarget.value)} />}
          {invalid && <small role="alert">Repair this allowed value before saving the definition.</small>}
          <button type="button" disabled={disabled} onClick={() => {
            setValues(removeListItem(values, index));
            setRawInputs((old) => removeRawListInput(old, index));
          }}>Remove</button>
        </div>;
      })}
      <button type="button" disabled={disabled} onClick={add}>Add allowed value</button>
      {values.length === 0 && <small>The configured list is empty; no supplied value is accepted.</small>}
    </div>}
    {Boolean(field.rawError) && <span role="alert">{errorText(field.rawError)}</span>}
  </div>;
}
