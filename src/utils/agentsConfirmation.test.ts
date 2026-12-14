import test from 'node:test';
import assert from 'node:assert/strict';
import { activateAllEngines, DRAGAO_AZUL_TEAM } from './agentsConfirmation.js';

test('confirma equipe completa com 4 agentes ativos', () => {
  assert.strictEqual(DRAGAO_AZUL_TEAM.length, 4);
  for (const agent of DRAGAO_AZUL_TEAM) {
    assert.strictEqual(agent.status, 'active');
  }
});

test('ativa todos os motores com sucesso', () => {
  const result = activateAllEngines();
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.activatedCount, 4);
  assert.ok(result.message.length > 0);
});
