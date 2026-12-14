import assert from 'node:assert/strict';
import test from 'node:test';
import { runStaticDiagnostics } from './codeAnalyzer';

test('não reporta erros em regex com colchetes e barras', () => {
  const code = [
    "const cleaned = query.replace(/[?!.,;:()\"]/g, ' ');",
    "return raw.replace(/```[\\s\\S]*?```/g, '');",
    'const ok = value / 2;',
  ].join('\n');
  const errors = runStaticDiagnostics(code, 'TypeScript').filter((item) => item.severity === 'error');
  assert.deepEqual(errors, []);
});

test('não reporta erros em template literal multilinha com interpolação', () => {
  const code = [
    'const url = `https://exemplo.com/api?q=${encodeURIComponent(q)}',
    '&limit=10`;',
    'const obj = { nome: `${primeiro} ${segundo}` };',
  ].join('\n');
  const errors = runStaticDiagnostics(code, 'TypeScript').filter((item) => item.severity === 'error');
  assert.deepEqual(errors, []);
});

test('não reporta delimitadores dentro de comentários de bloco', () => {
  const code = [
    '/*',
    '  exemplo: if (x) { faz(algo); }',
    '*/',
    'const ok = 1;',
  ].join('\n');
  const errors = runStaticDiagnostics(code, 'TypeScript').filter((item) => item.severity === 'error');
  assert.deepEqual(errors, []);
});

test('detecta delimitadores realmente desbalanceados', () => {
  const code = 'function quebrada() { const x = (1 + 2;';
  const errors = runStaticDiagnostics(code, 'TypeScript').filter((item) => item.severity === 'error');
  assert.ok(errors.length >= 1);
  assert.match(errors[0].message, /não foi fechado|inesperado/);
});

test('analisa os arquivos reais do projeto jaco sem erros', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const base = 'D:\\888\\jaco-ia-—-jacob-jaro\\src\\server';
  for (const file of ['jacoVoiceEngine.ts', 'jacoFastSearch.ts']) {
    let content: string;
    try {
      content = await fs.readFile(path.join(base, file), 'utf8');
    } catch {
      continue; // arquivo pode não existir em outro ambiente
    }
    const errors = runStaticDiagnostics(content, 'TypeScript').filter((item) => item.severity === 'error');
    assert.deepEqual(errors, [], `${file} não deve ter erros falsos`);
  }
});
