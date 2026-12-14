export interface ArrayStatsSummary {
  sum: number;
  average: number;
  count: number;
}

function assertFiniteNumberArray(values: readonly number[]): void {
  if (!Array.isArray(values)) {
    throw new TypeError('A entrada deve ser um array de números.');
  }

  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(
        `Elemento inválido no índice ${index}: esperado número finito.`,
      );
    }
  }
}

export function sumNumbers(values: readonly number[]): number {
  assertFiniteNumberArray(values);
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
}

export function averageNumbers(values: readonly number[]): number {
  assertFiniteNumberArray(values);
  if (values.length === 0) {
    throw new RangeError('Não é possível calcular a média de um array vazio.');
  }
  return sumNumbers(values) / values.length;
}

export function summarizeNumbers(values: readonly number[]): ArrayStatsSummary {
  const count = Array.isArray(values) ? values.length : 0;
  const sum = sumNumbers(values);
  const average = averageNumbers(values);
  return { sum, average, count };
}
