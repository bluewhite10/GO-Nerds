import assert from 'node:assert/strict';
import test from 'node:test';
import { uniqueId } from '../../server/engines/database';
import {
  adaptDevice,
  createTopic,
  ensureUser,
  getAdaptation,
  listTopics,
  platformStats,
  registerDevice,
  TOPIC_CATEGORIES,
} from '../../server/engines/platformService';

test('IDs são únicos mesmo em sequência rápida', () => {
  const ids = new Set(Array.from({ length: 200 }, () => uniqueId('usr')));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.match(id, /^usr_[a-z0-9]+_[a-f0-9-]+$/);
});

test('cria usuário com handle único e reusa o mesmo', async () => {
  const suffix = Math.random().toString(36).slice(2, 8);
  const first = await ensureUser({ handle: `Usuario Teste ${suffix}`, displayName: 'Teste' });
  const second = await ensureUser({ handle: `Usuario Teste ${suffix}` });
  assert.equal(first.id, second.id);
  assert.match(first.handle, /usuario-teste-/);
  assert.ok(first.id.startsWith('usr_'));
});

test('registra dispositivo e auto-adapta ao tamanho da tela', async () => {
  const user = await ensureUser({ handle: `Device User ${Math.random().toString(36).slice(2, 8)}` });
  const { device, adaptation } = await registerDevice({
    userId: user.id,
    label: 'Celular',
    platform: 'android',
    screenWidth: 390,
    screenHeight: 844,
    touch: true,
    reducedMotion: true,
    language: 'pt-BR',
  });
  assert.ok(device.id.startsWith('dev_'));
  assert.equal(adaptation.layout, 'compact');
  assert.equal(adaptation.columns, 1);
  assert.equal(adaptation.previewMode, 'modal');
  assert.equal(adaptation.features.animations, false);

  const desktop = await registerDevice({
    userId: user.id,
    platform: 'windows',
    screenWidth: 1920,
    screenHeight: 1080,
  });
  const wide = await adaptDevice(desktop.device.id);
  assert.equal(wide.layout, 'spacious');
  assert.equal(wide.columns, 4);
  assert.equal(wide.previewMode, 'sidebar');
  assert.ok(wide.features.threeD);
});

test('cria e pesquisa tópicos de conhecimento', async () => {
  const suffix = Math.random().toString(36).slice(2, 8);
  const topic = await createTopic({
    title: `Corrigindo bug de delimiter ${suffix}`,
    summary: 'Como evitar falsos positivos no analisador',
    content: 'Use um scanner de fluxo único que ignore regex e template literals.',
    category: 'bugfix',
    tags: ['diagnostico', 'typescript'],
  });
  assert.ok(topic.id.startsWith('tpc_'));
  assert.equal(topic.category, 'bugfix');
  const found = await listTopics({ search: `delimiter ${suffix}` });
  assert.ok(found.some((item) => item.id === topic.id));
  const byCategory = await listTopics({ category: 'bugfix', limit: 10 });
  assert.ok(byCategory.every((item) => item.category === 'bugfix'));
});

test('estatísticas da plataforma refletem o banco', async () => {
  const stats = await platformStats();
  assert.ok(stats.ok);
  assert.ok(stats.users > 0);
  assert.ok(stats.topics > 0);
  assert.deepEqual(stats.categories, TOPIC_CATEGORIES);
  assert.ok(stats.totalViews >= 0);
});
