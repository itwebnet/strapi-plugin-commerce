import React from 'react';
import { useField, unstable_useContentManagerContext } from '@strapi/strapi/admin';
import { errorText, parseScalar } from '../utils/attribute-editor';
import { useState, useEffect } from 'react';

export function AllowedValuesInput(props: any) {
  const field = useField(props.name);
  const context = unstable_useContentManagerContext();
  const type = context.form?.values?.valueType ?? props.attribute?.customFieldOptions?.valueType ?? props.type ?? 'string';
  const [rawInputs, setRawInputs] = useState<Record<number, string>>({});
  const values: unknown[] | null = Array.isArray(field.value) ? field.value : null;
  useEffect(() => {
    if (!Array.isArray(field.value) || !field.value.includes(null)) setRawInputs({});
  }, [field.value]);
  const disabled = Boolean(props.disabled || props.readOnly || props.submitting);
  const error = field.rawError;
  const setValues = (next: unknown[] | null) => field.onChange(props.name, next);
  const add = () => setValues([...(values ?? []), type === 'boolean' ? false : type === 'string' ? '' : 0]);
  const update = (index: number, raw: string) => {
    const parsed = parseScalar(type, raw);
    const next = [...(values ?? [])];
    next[index] = parsed.valid ? parsed.value : null;
    setValues(next);
    setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([key]) => Number(key) !== index)) : { ...old, [index]: raw });
  };
  return <div>
    <label><input type="checkbox" disabled={disabled} checked={values !== null}
      onChange={(event: any) => setValues(event.target.checked ? [] : null)} /> Configure allowed values</label>
    {values !== null && <div>
      {values.map((value, index) => <div key={index}>
        {type === 'boolean' ? <select disabled={disabled} value={String(value)} onChange={(event: any) => update(index, event.target.value)}>
          <option value="true">true</option><option value="false">false</option></select>
          : <input disabled={disabled} type="text" value={rawInputs[index] ?? (value === null ? '' : String(value))} onChange={(event: any) => update(index, event.target.value)} />}
        <button type="button" disabled={disabled} onClick={() => setValues(values.filter((_, item) => item !== index))}>Remove</button>
      </div>)}
      <button type="button" disabled={disabled} onClick={add}>Add allowed value</button>
      {values.length === 0 && <small>The configured list is empty; no supplied value is accepted.</small>}
    </div>}
    {error && <span role="alert">{errorText(error)}</span>}
  </div>;
}
