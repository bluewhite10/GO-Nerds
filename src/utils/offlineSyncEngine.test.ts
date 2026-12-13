import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSetupBundle,
  CLOUD_WORKSPACE_LIMITS,
  computeHybridSyncSummary,
  computeSetupSignature,
  enqueueOutboxMutation,
  mergeWorkspaceSnapshots,
  parseSetupBundle,
  removeOutboxMutation,
  sanitizeWorkspaceForCloud,
} from './offlineSyncEngine';
import {
  DEFAULT_AUTONOMOUS_PERMISSIONS,
  INITIAL_PROJECT_MEMORY,
  STARTER_WORKSPACE_FILES,
} from '../data/marketCatalog';
import { DEFAULT_VISUAL_SETTINGS } from '../data/themesAndPlugins';
import type { PersistedWorkspaceSnapshot } from '../types/koda';

test('sanitizeWorkspaceForCloud enforces Firestore file count and size caps', () => {
  const oversizedFiles = Array.from({ length: 30 }, (_, i) => ({
    id: `file ${i}!`,
    path: `src/module_${i}.ts`,
    language: 'TypeScript',
    content: 'x'.repeat(30000),
  }));

  const safe = sanitizeWorkspaceForCloud(
    oversizedFiles,
    'src/module_0.ts',
    'MinhaPastaMuitoLonga'.repeat(10),
  );

  assert.equal(safe.files.length <= CLOUD_WORKSPACE_LIMITS.maxFiles, true);
  assert.equal(safe.truncatedFileCount >= 10, true);
  assert.equal(safe.openedFolderName.length <= CLOUD_WORKSPACE_LIMITS.maxFolderNameChars, true);
  for (const f of safe.files) {
    assert.equal(/^[a-zA-Z0-9_-]+$/.test(f.id), true);
    assert.equal(f.content.length <= CLOUD_WORKSPACE_LIMITS.maxFileContentChars, true);
  }
});

test('mergeWorkspaceSnapshots selects the freshest snapshot cleanly', () => {
  const older: PersistedWorkspaceSnapshot = {
    workspaceKey: 'default',
    updatedAt: '2026-12-01T10:00:00.000Z',
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    openedFolderName: null,
    memory: INITIAL_PROJECT_MEMORY,
    permissions: DEFAULT_AUTONOMOUS_PERMISSIONS,
    visualSettings: DEFAULT_VISUAL_SETTINGS,
    customProviders: [],
  };

  const newer: PersistedWorkspaceSnapshot = {
    ...older,
    updatedAt: '2026-12-13T15:00:00.000Z',
    visualSettings: {
      ...DEFAULT_VISUAL_SETTINGS,
      themeId: 'abyssal-blue',
    },
  };

  const merged = mergeWorkspaceSnapshots([older, null, newer]);
  assert.ok(merged);
  assert.equal(merged.visualSettings.themeId, 'abyssal-blue');
});

test('enqueueOutboxMutation deduplicates by dedupKey and removeOutboxMutation drains cleanly', () => {
  let queue = enqueueOutboxMutation([], {
    id: 'm1',
    target: 'server',
    kind: 'workspace_snapshot',
    dedupKey: 'server:workspace_snapshot',
    updatedAt: '2026-12-13T10:00:00.000Z',
    payload: { v: 1 },
  });

  queue = enqueueOutboxMutation(queue, {
    id: 'm2',
    target: 'server',
    kind: 'workspace_snapshot',
    dedupKey: 'server:workspace_snapshot',
    updatedAt: '2026-12-13T10:05:00.000Z',
    payload: { v: 2 },
  });

  queue = enqueueOutboxMutation(queue, {
    id: 'm3',
    target: 'cloud',
    kind: 'visual_settings',
    dedupKey: 'cloud:visual_settings',
    updatedAt: '2026-12-13T10:06:00.000Z',
    payload: { v: 3 },
  });

  assert.equal(queue.length, 2);
  assert.equal(queue.find((x) => x.id === 'm2')?.updatedAt, '2026-12-13T10:05:00.000Z');

  queue = removeOutboxMutation(queue, 'm2');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].id, 'm3');
});

test('computeHybridSyncSummary reports simultaneous active vs offline queued states accurately', () => {
  const fullActive = computeHybridSyncSummary({
    isOnline: true,
    serverReachable: true,
    isAuthenticated: true,
    syncPluginEnabled: true,
    offlinePluginEnabled: true,
    syncingServer: false,
    syncingCloud: false,
    pendingOutbox: [],
    lastLocalSavedAt: '2026-12-13T12:00:00.000Z',
    lastServerSyncedAt: '2026-12-13T12:00:01.000Z',
    lastCloudSyncedAt: '2026-12-13T12:00:02.000Z',
  });
  assert.equal(fullActive.tiers.local.state, 'active');
  assert.equal(fullActive.tiers.server.state, 'active');
  assert.equal(fullActive.tiers.cloud.state, 'active');
  assert.match(fullActive.overallLabel, /Tripla Persistência Ativa/);

  const offlineQueued = computeHybridSyncSummary({
    isOnline: false,
    serverReachable: false,
    isAuthenticated: true,
    syncPluginEnabled: true,
    offlinePluginEnabled: true,
    syncingServer: false,
    syncingCloud: false,
    pendingOutbox: [
      {
        id: 'q1',
        target: 'cloud',
        kind: 'workspace_snapshot',
        dedupKey: 'cloud:ws',
        updatedAt: '2026-12-13T12:05:00.000Z',
        payload: {},
      },
    ],
    lastLocalSavedAt: '2026-12-13T12:05:00.000Z',
    lastServerSyncedAt: null,
    lastCloudSyncedAt: null,
  });
  assert.equal(offlineQueued.tiers.local.state, 'active');
  assert.equal(offlineQueued.tiers.cloud.state, 'queued');
  assert.match(offlineQueued.overallLabel, /Modo Offline/);
});

test('buildSetupBundle and parseSetupBundle round-trip and reject invalid payloads', () => {
  const bundle = buildSetupBundle({
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    openedFolderName: 'meu-app',
    memory: INITIAL_PROJECT_MEMORY,
    permissions: DEFAULT_AUTONOMOUS_PERMISSIONS,
    visualSettings: DEFAULT_VISUAL_SETTINGS,
    customProviders: [],
    sessions: [],
  });

  const roundTripped = parseSetupBundle(JSON.stringify(bundle));
  assert.equal(roundTripped.files.length, STARTER_WORKSPACE_FILES.length);
  assert.equal(roundTripped.openedFolderName, 'meu-app');

  assert.throws(() => parseSetupBundle('{bad json'), /JSON válido/);
  assert.throws(() => parseSetupBundle(JSON.stringify({ format: 'wrong' })), /Versão incompatível/);
});

test('computeSetupSignature changes when visualSettings or files change', () => {
  const baseSig = computeSetupSignature({
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    visualSettings: DEFAULT_VISUAL_SETTINGS,
    memory: INITIAL_PROJECT_MEMORY,
    permissions: DEFAULT_AUTONOMOUS_PERMISSIONS,
    customProviders: [],
  });

  const changedSig = computeSetupSignature({
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    visualSettings: { ...DEFAULT_VISUAL_SETTINGS, themeId: 'abyssal-blue' },
    memory: INITIAL_PROJECT_MEMORY,
    permissions: DEFAULT_AUTONOMOUS_PERMISSIONS,
    customProviders: [],
  });

  assert.notEqual(baseSig, changedSig);
});
