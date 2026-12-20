import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCommercial, validateCurrency, validatePriceAmount, validateSku, validateStock } from '../../server/src/services/commercial-validation';

test('decimal strings preserve arbitrary precision grammar without numeric coercion', () => {
  for (const amount of ['0', '49.90', '0.001', '9007199254740993.01']) assert.deepEqual(validatePriceAmount(amount), []);
  for (const amount of [-1, 1.5, '1e3', ' 1', '01', '-1', '']) assert.equal(validatePriceAmount(amount).length, 1);
});

test('price pair must be present together and complete commercial values are required only for publish', () => {
  assert.equal(validateCommercial({ priceAmount: '1' }, false)[0]?.reason, 'INVALID_PRICE');
  assert.equal(validateCommercial({}, false).length, 0);
  assert.equal(validateCommercial({}, true).filter((error) => error.reason === 'INCOMPLETE_PUBLICATION').length, 4);
});

test('currency membership, stock range and exact case-sensitive SKU rules', () => {
  assert.deepEqual(validateCurrency('USD'), []);
  assert.equal(validateCurrency('ZZZ').length, 1);
  assert.deepEqual(validateStock(0), []);
  assert.deepEqual(validateStock(2147483647), []);
  assert.equal(validateStock(-1).length, 1);
  assert.equal(validateStock(1.2).length, 1);
  assert.deepEqual(validateSku('SYN-A'), []);
  assert.equal(validateSku(' SYN-A').length, 1);
});
