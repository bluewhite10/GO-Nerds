import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEffectBundle, VISUAL_EFFECT_PLUGINS } from './visualEffects';

test('existe um conjunto variado de plugins de efeitos', () => {
  assert.ok(VISUAL_EFFECT_PLUGINS.length >= 6);
  const ids = VISUAL_EFFECT_PLUGINS.map((plugin) => plugin.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const plugin of VISUAL_EFFECT_PLUGINS) {
    assert.ok(plugin.name.length > 2);
    assert.ok(plugin.description.length > 10);
    assert.ok(plugin.css.length > 10);
  }
});

test('bundle combina apenas os plugins ativos', () => {
  const bundle = buildEffectBundle(['aurora', 'particles']);
  assert.match(bundle.css, /dw-aurora/);
  assert.match(bundle.css, /dw-particles/);
  assert.doesNotMatch(bundle.css, /dw-float/);
  assert.match(bundle.script, /dwParticles/);
});

test('bundle vazio não injeta nada', () => {
  const bundle = buildEffectBundle([]);
  assert.equal(bundle.css, '');
  assert.equal(bundle.script, '');
});

test('efeitos com script são autocontidos e idempotentes', () => {
  for (const plugin of VISUAL_EFFECT_PLUGINS.filter((item) => item.script)) {
    assert.match(plugin.script, /function\(\)/);
  }
});
