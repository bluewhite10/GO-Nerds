import assert from 'node:assert/strict';
import test from 'node:test';
import { PUBLIC_AGENTS, agentSummary, findAgent } from '../../server/engines/agentCatalog';

test('o comandante OUTONO lidera a equipe', () => {
  const outono = findAgent('outono');
  assert.ok(outono);
  assert.equal(outono.name, 'OUTONO');
  assert.equal(outono.role, 'commander');
  assert.equal(outono.stageOrder, 0);
  assert.ok(outono.capabilities.length >= 4);
  assert.match(outono.endpoint, /outono/);
});

test('os quatro agentes são públicos e conhecidos', () => {
  const agents = PUBLIC_AGENTS.filter((agent) => agent.role === 'agent');
  assert.equal(agents.length, 4);
  const ids = agents.map((agent) => agent.id);
  assert.deepEqual(ids, ['architect', 'core', 'shield', 'forge']);
  for (const agent of agents) {
    assert.ok(agent.name.includes('Blue'));
    assert.ok(agent.endpoint.startsWith('/api/agents/'));
    assert.ok(agent.capabilities.length >= 3);
    assert.ok(agent.specialties.length >= 3);
    assert.ok(agent.description.length > 40);
    assert.ok(agent.mindset.length > 30);
  }
});

test('busca por id atual ou legado encontra o agente', () => {
  assert.equal(findAgent('core')?.name, 'Blue Core');
  assert.equal(findAgent('blue-core')?.name, 'Blue Core');
  assert.equal(findAgent('BLUE-SHIELD')?.name, 'Blue Shield');
  assert.equal(findAgent('outono')?.name, 'OUTONO');
  assert.equal(findAgent('inexistente'), undefined);
});

test('resumo expõe especialidades, endpoints e papéis para a API', () => {
  const summary = agentSummary();
  assert.equal(summary.length, 5);
  for (const item of summary) {
    assert.ok(Array.isArray(item.specialties));
    assert.ok(typeof item.endpoint === 'string');
  }
});
