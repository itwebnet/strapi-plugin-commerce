import React, { useCallback, useEffect, useState } from 'react';
import { Button, Field, Flex, SingleSelect, SingleSelectOption, TextInput, Typography } from '@strapi/design-system';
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

// The pinned public Content Manager context is URL-based. It cannot identify
// the record in a relation dialog. Do not mount the page scope adapter there.
export function AttributesInput(props: InputProps) {
  const [surface, setSurface] = useState<'pending' | 'page' | 'dialog'>('pending');
  const identifySurface = useCallback((element: HTMLDivElement | null) => {
    if (element) setSurface(element.closest('[role="dialog"], [aria-modal="true"]') ? 'dialog' : 'page');
  }, []);

  return <div ref={identifySurface}>
    {surface === 'dialog' && <Typography textColor="neutral600" role="status">Open this entry on its own page to edit characteristics. Existing values are retained.</Typography>}
    {surface === 'page' && <PageAttributesInput {...props} />}
  </div>;
}

function PageAttributesInput(props: InputProps) {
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
    if (rawInputs[key] !== undefined) return <TextInput disabled={disabled} value={rawInputs[key]} aria-invalid="true" onChange={(event) => {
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
      return <SingleSelect disabled={disabled} value={selected} aria-invalid={present && !storedIsOption} onChange={(selectedValue) => {
        const token = String(selectedValue);
        const next = valueFromChoiceToken(token, options);
        if (token === 'unset') write(clearMap(map, key));
        else if (next !== undefined || token === choiceToken('')) write(editMap(map, key, next));
      }}>
        <SingleSelectOption value="unset">Unset</SingleSelectOption>
        {selected === 'incompatible' && <SingleSelectOption value="incompatible" disabled>Stored value is incompatible: {String(value)}</SingleSelectOption>}
        {options.map((option, index) => <SingleSelectOption key={`${choiceToken(option)}:${index}`} value={choiceToken(option)}>{option === '' ? '(empty string)' : String(option)}</SingleSelectOption>)}
      </SingleSelect>;
    }
    if (definition.valueType === 'boolean') {
      const selected = !present ? 'unset' : typeof value === 'boolean' ? String(value) : 'incompatible';
      return <SingleSelect disabled={disabled} value={selected} aria-invalid={present && typeof value !== 'boolean'} onChange={(selectedValue) => {
        if (selectedValue === 'unset') write(clearMap(map, key));
        else if (selectedValue === 'true' || selectedValue === 'false') write(editMap(map, key, selectedValue === 'true'));
      }}>
        <SingleSelectOption value="unset">Unset</SingleSelectOption>
        {selected === 'incompatible' && <SingleSelectOption value="incompatible" disabled>Stored value is incompatible: {String(value)}</SingleSelectOption>}
        <SingleSelectOption value="true">true</SingleSelectOption><SingleSelectOption value="false">false</SingleSelectOption>
      </SingleSelect>;
    }
    const compatible = !present || scalarCompatible(definition.valueType, value);
    return <TextInput disabled={disabled} value={value === undefined || value === null ? '' : String(value)} aria-invalid={!compatible} onChange={(event) => {
      const raw = event.currentTarget.value;
      const parsed = parseScalar(definition.valueType, raw);
      write(editMap(map, key, parsed.valid ? parsed.value : null));
      setRawInputs((old) => parsed.valid ? Object.fromEntries(Object.entries(old).filter(([rawKey]) => rawKey !== key)) : { ...old, [key]: raw });
    }} />;
  };

  return <Flex direction="column" alignItems="stretch" gap={4} aria-label="Attributes editor">
    {scope.loading && <Typography textColor="neutral600">Loading applicable characteristics…</Typography>}
    {scope.message && <Typography textColor="neutral600" role="status">{scope.message}</Typography>}
    {malformed && <Typography textColor="danger600" role="alert">Stored attributes are malformed. They were retained and cannot be edited until corrected.</Typography>}
    {scope.complete && definitions.length === 0 && <Typography textColor="neutral600">No readable characteristics are configured.</Typography>}
    {definitions.map((definition) => {
      const present = Object.hasOwn(map, definition.key);
      const value = map[definition.key];
      const incompatible = present && value !== null && !Array.isArray(definition.allowedValues) && !scalarCompatible(definition.valueType, value);
      const unlisted = present && value !== null && Array.isArray(definition.allowedValues) &&
        !definition.allowedValues.some((option) => scalarCompatible(definition.valueType, option) && choiceToken(option) === choiceToken(value as string | number | boolean));
      const error = nestedErrorText(field.rawError, definition.key);
      const message = error || ((incompatible || unlisted || value === null) && present
        ? 'The stored value does not match the current definition. Choose a valid value or clear it.' : undefined);
      const hints = [`${definition.key} · ${definition.valueType}`];
      if (definition.required && !present) hints.push('This value is needed before publication.');
      if (Array.isArray(definition.allowedValues) && definition.allowedValues.length === 0) hints.push('No supplied value is accepted until the list is configured.');
      return <Flex key={definition.documentId} direction="column" alignItems="stretch" gap={2}>
        <Field.Root name={`${props.name}.${definition.key}`} error={message} hint={hints.join(' — ')}>
          <Field.Label>{definition.displayName || definition.key} {definition.required ? '(required)' : '(optional)'}</Field.Label>
          <Flex gap={2} alignItems="center">
            <Flex direction="column" alignItems="stretch" flex={1}>{renderControl(definition)}</Flex>
            <Button type="button" variant="tertiary" disabled={disabled || !present} onClick={() => {
              write(clearMap(map, definition.key));
              setRawInputs((old) => Object.fromEntries(Object.entries(old).filter(([key]) => key !== definition.key)));
            }}>Clear</Button>
          </Flex>
          <Field.Hint />
          <Field.Error />
        </Field.Root>
      </Flex>;
    })}
    {Object.entries(map).filter(([key]) => !definitions.some((definition) => definition.key === key)).map(([key, value]) => (
      <Flex key={key} direction="column" alignItems="stretch" gap={2}>
        <Typography>{key}: {typeof value === 'string' ? value : JSON.stringify(value)}</Typography>
        <Typography textColor="neutral600">Stored value has no readable applicable definition. Repair it explicitly or clear it.</Typography>
        <Flex><Button type="button" variant="tertiary" disabled={disabled} onClick={() => write(clearMap(map, key))}>Clear</Button></Flex>
      </Flex>
    ))}
    {Boolean(field.rawError) && typeof field.rawError === 'string' && <Typography textColor="danger600" role="alert">{errorText(field.rawError)}</Typography>}
  </Flex>;
}
