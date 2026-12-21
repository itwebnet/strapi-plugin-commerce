import React, { useEffect, useState } from 'react';
import { Button, Checkbox, Field, Flex, SingleSelect, SingleSelectOption, TextInput, Typography } from '@strapi/design-system';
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
  return <Flex direction="column" alignItems="stretch" gap={3}>
    {!type && <Typography textColor="danger600" role="alert">Select a supported live value type before configuring allowed values.</Typography>}
    {malformed && <Typography textColor="danger600" role="alert">The stored allowed-value list is malformed and was retained.</Typography>}
    <Field.Root name={props.name} error={field.rawError ? errorText(field.rawError) : undefined}>
      <Field.Label>Allowed values</Field.Label>
      <Checkbox disabled={disabled} checked={values !== null}
        onCheckedChange={(checked) => {
          setValues(checked === true ? [] : null);
          setRawInputs({});
        }}>Configure allowed values</Checkbox>
      <Field.Error />
    </Field.Root>
    {values !== null && type && <Flex direction="column" alignItems="stretch" gap={3}>
      {values.map((value, index) => {
        const invalid = value === null || (type === 'string' ? typeof value !== 'string'
          : type === 'boolean' ? typeof value !== 'boolean'
            : typeof value !== 'number' || (type === 'integer' && !Number.isSafeInteger(value)) || (type === 'number' && !Number.isFinite(value)));
        return <Flex key={index} alignItems="flex-end" gap={2}>
          <Flex direction="column" alignItems="stretch" flex={1}>
            <Field.Root name={`${props.name}.${index}`} error={invalid ? 'Repair this allowed value before saving the definition.' : undefined}>
              <Field.Label>Value {index + 1}</Field.Label>
              {type === 'boolean' ? <SingleSelect disabled={disabled} value={typeof value === 'boolean' ? String(value) : 'invalid'} onChange={(selected) => {
                if (selected !== 'invalid') update(index, String(selected));
              }}>
                {invalid && <SingleSelectOption value="invalid" disabled>Invalid stored value: {String(rawInputs[index] ?? value)}</SingleSelectOption>}
                <SingleSelectOption value="true">true</SingleSelectOption><SingleSelectOption value="false">false</SingleSelectOption>
              </SingleSelect> : <TextInput disabled={disabled} value={rawInputs[index] ?? (value === null ? '' : String(value))} onChange={(event) => update(index, event.currentTarget.value)} />}
              <Field.Error />
            </Field.Root>
          </Flex>
          <Button type="button" variant="tertiary" disabled={disabled} onClick={() => {
            setValues(removeListItem(values, index));
            setRawInputs((old) => removeRawListInput(old, index));
          }}>Remove</Button>
        </Flex>;
      })}
      <Flex>
        <Button type="button" variant="secondary" disabled={disabled} onClick={add}>Add allowed value</Button>
      </Flex>
      {values.length === 0 && <Typography textColor="neutral600">The configured list is empty; no supplied value is accepted.</Typography>}
    </Flex>}
  </Flex>;
}
