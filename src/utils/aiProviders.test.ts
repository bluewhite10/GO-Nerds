import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allProviderStatuses,
  findProvider,
  KNOWN_PROVIDERS,
  statusOf,
} from '../../server/engines/aiProviders';

test('registra provedores de várias IAs', () => {
  const ids = KNOWN_PROVIDERS.map((provider) => provider.id);
  for (const id of ['google-gemini', 'openai', 'anthropic', 'deepseek', 'mistral', 'openrouter', 'ollama']) {
    assert.ok(ids.includes(id), `${id} deve estar disponível`);
  }
});

test('status indica quais tokens estão configurados', () => {
  const statuses = allProviderStatuses();
  assert.equal(statuses.length, KNOWN_PROVIDERS.length);
  for (const status of statuses) {
    assert.ok(typeof status.tokenConfigured === 'boolean');
    assert.ok(status.models.length > 0);
  }
  const gemini = statuses.find((item) => item.id === 'google-gemini');
  assert.ok(gemini);
  assert.equal(gemini.tokenConfigured, Boolean(process.env.GEMINI_API_KEY?.trim()));
});

test('ollama é local e não exige token', () => {
  const ollama = findProvider('ollama');
  assert.ok(ollama);
  const status = statusOf(ollama);
  assert.equal(status.envVarName, 'NONE');
  assert.equal(status.tokenConfigured, true);
});

test('busca por nome ou id', () => {
  assert.equal(findProvider('OpenAI')?.id, 'openai');
  assert.equal(findProvider('deepseek')?.id, 'deepseek');
  assert.equal(findProvider('inexistente'), undefined);
});
