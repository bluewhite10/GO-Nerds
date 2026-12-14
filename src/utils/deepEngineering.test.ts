import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGENT_ROLES,
  buildDeepEngineeringPrompt,
  CLEAN_CODE_RULES,
  type DeepAgentId,
} from '../../server/engines/deepEngineering';

test('os quatro agentes profundos estão definidos com mentalidade e entregas', () => {
  const ids: DeepAgentId[] = ['architect', 'core', 'shield', 'forge'];
  for (const id of ids) {
    const role = AGENT_ROLES[id];
    assert.ok(role.name.length > 0);
    assert.ok(role.title.length > 0);
    assert.ok(role.mindset.length > 40, `${id} deve ter mentalidade descrita`);
    assert.ok(role.delivers.length >= 3, `${id} deve listar entregas`);
  }
});

test('regras de engenharia cobrem limpeza, segurança e testes', () => {
  const ids = CLEAN_CODE_RULES.map((rule) => rule.id);
  assert.ok(ids.includes('no-dead-code'));
  assert.ok(ids.includes('security-first'));
  assert.ok(ids.includes('test-the-behavior'));
  assert.ok(ids.includes('accessible-ui'));
  for (const rule of CLEAN_CODE_RULES) {
    assert.ok(rule.detail.length > 20, `${rule.id} deve ter detalhe explicativo`);
  }
});

test('prompt profundo inclui mentalidade, regras e critérios de bug', () => {
  const prompt = buildDeepEngineeringPrompt();
  assert.match(prompt, /PROGRAMADOR PROFUNDO/);
  assert.match(prompt, /Blue Architect/);
  assert.match(prompt, /Blue Forge/);
  assert.match(prompt, /AO CORRIGIR UM BUG/);
  assert.match(prompt, /Critérios de aceite/i);
  assert.match(prompt, /node:test/);
});
