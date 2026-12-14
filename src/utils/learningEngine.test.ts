import assert from 'node:assert/strict';
import test from 'node:test';
import { learnFromDifficulties, learnFromScripts, listInsights } from '../../server/engines/learningEngine';

test('aprende convenções de scripts de usuários', async () => {
  const analyzed = await learnFromScripts([
    {
      path: 'src/utils/meuModulo.ts',
      content: [
        'export function somar(a: number, b: number): number {',
        '  if (!Number.isFinite(a)) throw new TypeError("a invalido");',
        '  return a + b;',
        '}',
        'export interface Resultado { ok: boolean }',
        "import test from 'node:test';",
      ].join('\n'),
    },
  ]);
  assert.equal(analyzed, 1);
  const insights = await listInsights(80);
  assert.ok(insights.some((item) => item.source === 'script'));
  assert.ok(insights.some((item) => item.category === 'convention'));
  assert.ok(insights.some((item) => item.category === 'pattern'));
});

test('aprende com dificuldades reais de execuções', async () => {
  const analyzed = await learnFromDifficulties([
    'Typecheck falhou: TS2322 tipo incompatível.',
    'Testes falharam: expected 3 but got 2.',
    'git commit falhou: há alterações não commitadas.',
  ]);
  assert.equal(analyzed, 3);
  const insights = await listInsights(80);
  assert.ok(insights.some((item) => item.source === 'difficulty'));
  assert.ok(insights.some((item) => item.id.includes('failtypecheck')));
});

test('a confiança aumenta quando a mesma lição reaparece', async () => {
  const marker = `TS${Math.floor(Math.random() * 9000 + 1000)}`;
  await learnFromDifficulties([`Typecheck falhou: ${marker} tipo incompatível.`]);
  const before = await listInsights(80);
  const target = before.find((item) => item.id.includes('failtypecheck'));
  assert.ok(target);
  const initialConfidence = target.confidence;
  const initialOccurrences = target.occurrences;
  await learnFromDifficulties([`Typecheck falhou novamente: ${marker} segundo caso.`]);
  const after = await listInsights(80);
  const updated = after.find((item) => item.id === target.id);
  assert.ok(updated);
  assert.equal(updated.occurrences, initialOccurrences + 1);
  assert.ok(updated.confidence >= initialConfidence);
});
