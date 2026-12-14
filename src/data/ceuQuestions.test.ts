import test from 'node:test';
import assert from 'node:assert/strict';
import { CEU_FINAL_QUESTION_COUNT, CEU_STAGES } from './ceuQuestions';

test('o jogo tem 7 estágios/portas, cada um com 6 perguntas (42 no total)', () => {
  assert.equal(CEU_STAGES.length, 7);
  for (const stage of CEU_STAGES) {
    assert.equal(stage.questions.length, 6, `estágio ${stage.id} deve ter 6 perguntas`);
    assert.ok(stage.name.length > 0);
    assert.ok(stage.voiceLine.length > 10);
  }
  assert.equal(CEU_FINAL_QUESTION_COUNT, 42);
});

test('cada pergunta tem 4 opções distintas e exatamente uma correta válida', () => {
  for (const stage of CEU_STAGES) {
    for (const q of stage.questions) {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4, `opções duplicadas em: ${q.question}`);
      assert.ok(
        Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4,
        `correctIndex inválido em: ${q.question}`,
      );
      assert.ok(q.reference.length >= 3, `sem referência bíblica em: ${q.question}`);
      assert.ok(q.explanation.length >= 15, `sem explicação em: ${q.question}`);
    }
  }
});

test('a última porta conduz ao Céu/Trono', () => {
  const last = CEU_STAGES[CEU_STAGES.length - 1];
  assert.match(last.name, /Céu/);
  assert.match(last.verse, /Ap\s*4/);
  assert.ok(last.questions.some((q) => /trono/i.test(q.question + q.explanation)));
});
