import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  averageNumbers,
  sumNumbers,
  summarizeNumbers,
} from './arrayStats.ts';

describe('arrayStats', () => {
  describe('sumNumbers', () => {
    it('soma números positivos, negativos e zero', () => {
      assert.equal(sumNumbers([1, 2, 3, 4]), 10);
      assert.equal(sumNumbers([-5, 5, 0]), 0);
      assert.equal(sumNumbers([]), 0);
    });

    it('soma números decimais corretamente', () => {
      assert.ok(Math.abs(sumNumbers([0.1, 0.2, 0.3]) - 0.6) < 1e-12);
    });

    it('rejeita entradas que não são array ou contêm valores não finitos', () => {
      assert.throws(
        () => sumNumbers('nao-array' as unknown as number[]),
        TypeError,
      );
      assert.throws(() => sumNumbers([1, Number.NaN, 3]), TypeError);
      assert.throws(() => sumNumbers([1, Number.POSITIVE_INFINITY]), TypeError);
      assert.throws(
        () => sumNumbers([1, '2' as unknown as number]),
        TypeError,
      );
    });
  });

  describe('averageNumbers', () => {
    it('calcula a média aritmética de arrays válidos', () => {
      assert.equal(averageNumbers([10, 20, 30]), 20);
      assert.equal(averageNumbers([42]), 42);
      assert.equal(averageNumbers([-10, 10]), 0);
    });

    it('rejeita array vazio e valores inválidos', () => {
      assert.throws(() => averageNumbers([]), RangeError);
      assert.throws(() => averageNumbers([1, Number.NEGATIVE_INFINITY]), TypeError);
    });
  });

  describe('summarizeNumbers', () => {
    it('retorna soma, média e quantidade', () => {
      assert.deepEqual(summarizeNumbers([2, 4, 6]), {
        sum: 12,
        average: 4,
        count: 3,
      });
    });
  });
});
