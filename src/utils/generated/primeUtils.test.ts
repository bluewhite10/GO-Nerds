import test from 'node:test';
import assert from 'node:assert/strict';
import { ehPrimo, primosAte, somaPrimos } from './primeUtils.ts';

test('ehPrimo valida casos felizes e bordas corretamente', () => {
  assert.equal(ehPrimo(2), true);
  assert.equal(ehPrimo(3), true);
  assert.equal(ehPrimo(4), false);
  assert.equal(ehPrimo(11), true);
  assert.equal(ehPrimo(1), false);
  assert.equal(ehPrimo(0), false);
  assert.equal(ehPrimo(-5), false);
});

test('ehPrimo rejeita entradas inválidas com TypeError', () => {
  assert.throws(() => ehPrimo('7' as unknown as number), TypeError);
  assert.throws(() => ehPrimo(NaN), TypeError);
  assert.throws(() => ehPrimo(5.5), TypeError);
});

test('primosAte retorna lista correta de primos até o limite', () => {
  assert.deepEqual(primosAte(10), [2, 3, 5, 7]);
  assert.deepEqual(primosAte(1), []);
  assert.deepEqual(primosAte(2), [2]);
});

test('primosAte rejeita limite inválido', () => {
  assert.throws(() => primosAte('10' as unknown as number), TypeError);
});

test('somaPrimos calcula a soma corretamente', () => {
  assert.equal(somaPrimos(10), 17);
  assert.equal(somaPrimos(1), 0);
});
