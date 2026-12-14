export function ehPrimo(n: unknown): boolean {
  if (typeof n !== 'number' || !Number.isInteger(n) || Number.isNaN(n)) {
    throw new TypeError('Entrada inválida: deve ser um número inteiro.');
  }
  if (n <= 1) {
    return false;
  }
  if (n <= 3) {
    return true;
  }
  if (n % 2 === 0 || n % 3 === 0) {
    return false;
  }
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) {
      return false;
    }
  }
  return true;
}

export function primosAte(limite: unknown): number[] {
  if (typeof limite !== 'number' || !Number.isInteger(limite) || Number.isNaN(limite)) {
    throw new TypeError('Entrada inválida: o limite deve ser um número inteiro.');
  }
  if (limite < 2) {
    return [];
  }
  const primos: number[] = [];
  for (let i = 2; i <= limite; i++) {
    if (ehPrimo(i)) {
      primos.push(i);
    }
  }
  return primos;
}

export function somaPrimos(limite: unknown): number {
  const primos = primosAte(limite);
  return primos.reduce((acumulador, atual) => acumulador + atual, 0);
}
