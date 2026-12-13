import type {
  AIProvider,
  AutonomousPermissions,
  CodingSession,
  HybridSyncSummary,
  OutboxMutation,
  PdfKnowledgeDoc,
  PersistedSetupBundle,
  PersistedWorkspaceSnapshot,
  ProjectMemory,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from '../types/koda';

export const CLOUD_WORKSPACE_LIMITS = {
  maxFiles: 20,
  maxFileContentChars: 25000,
  maxTotalContentChars: 420000,
  maxPathChars: 160,
  maxFolderNameChars: 120,
} as const;

export interface CloudSafeWorkspacePayload {
  files: WorkspaceFile[];
  activeFilePath: string;
  openedFolderName: string;
  truncatedFileCount: number;
}

export function sanitizeWorkspaceForCloud(
  files: WorkspaceFile[],
  activeFilePath: string,
  openedFolderName: string | null,
): CloudSafeWorkspacePayload {
  const safeFiles: WorkspaceFile[] = [];
  let runningChars = 0;

  for (const file of files) {
    if (safeFiles.length >= CLOUD_WORKSPACE_LIMITS.maxFiles) break;
    const cleanId =
      (file.id || `file_${safeFiles.length}`)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 64) || `file_${safeFiles.length}`;
    const cleanPath = (file.path || `arquivo_${safeFiles.length}.txt`).slice(
      0,
      CLOUD_WORKSPACE_LIMITS.maxPathChars,
    );
    const cleanLang = (file.language || 'Text').slice(0, 40);
    const remainingBudget = CLOUD_WORKSPACE_LIMITS.maxTotalContentChars - runningChars;
    if (remainingBudget <= 0) break;

    const maxAllowedForFile = Math.min(
      CLOUD_WORKSPACE_LIMITS.maxFileContentChars,
      remainingBudget,
    );
    const cleanContent = (file.content || '').slice(0, maxAllowedForFile);
    runningChars += cleanContent.length;

    safeFiles.push({
      id: cleanId,
      path: cleanPath,
      language: cleanLang,
      content: cleanContent,
    });
  }

  return {
    files: safeFiles,
    activeFilePath: (activeFilePath || safeFiles[0]?.path || '').slice(
      0,
      CLOUD_WORKSPACE_LIMITS.maxPathChars,
    ),
    openedFolderName: (openedFolderName || '').slice(
      0,
      CLOUD_WORKSPACE_LIMITS.maxFolderNameChars,
    ),
    truncatedFileCount: Math.max(0, files.length - safeFiles.length),
  };
}

export function computeSetupSignature(parts: {
  files: WorkspaceFile[];
  activeFilePath: string;
  visualSettings: VisualEnvironmentSettings;
  memory: ProjectMemory;
  permissions: AutonomousPermissions;
  customProviders: AIProvider[];
  knowledgeDocs?: PdfKnowledgeDoc[];
}): string {
  const raw = JSON.stringify({
    f: parts.files.map((x) => [x.id, x.path, x.content.length, x.content.slice(0, 120), x.content.slice(-120)]),
    af: parts.activeFilePath,
    v: parts.visualSettings,
    m: parts.memory,
    p: parts.permissions,
    cp: parts.customProviders.map((c) => [c.id, c.enabled, c.baseUrl, c.models.length]),
    kd: (parts.knowledgeDocs || []).map((k) => [k.id, k.enabled, k.uploadedAt, k.title]),
  });
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${raw.length}:${(hash >>> 0).toString(36)}`;
}

export function mergeWorkspaceSnapshots(
  candidates: Array<PersistedWorkspaceSnapshot | null | undefined>,
): PersistedWorkspaceSnapshot | null {
  const valid = candidates.filter(
    (c): c is PersistedWorkspaceSnapshot =>
      Boolean(c && typeof c.updatedAt === 'string' && Array.isArray(c.files) && c.files.length > 0),
  );
  if (valid.length === 0) return null;

  const sorted = [...valid].sort((a, b) => {
    const tA = Date.parse(a.updatedAt) || 0;
    const tB = Date.parse(b.updatedAt) || 0;
    return tB - tA;
  });

  const winner = sorted[0];
  return {
    ...winner,
    visualSettings: {
      ...winner.visualSettings,
      enabledPlugins: {
        ...(winner.visualSettings?.enabledPlugins || {}),
      },
    },
    knowledgeDocs: Array.isArray(winner.knowledgeDocs) ? winner.knowledgeDocs : [],
  };
}

export function enqueueOutboxMutation(
  queue: OutboxMutation[],
  incoming: OutboxMutation,
): OutboxMutation[] {
  const filtered = queue.filter((item) => item.dedupKey !== incoming.dedupKey);
  return [...filtered, incoming].slice(-40);
}

export function removeOutboxMutation(
  queue: OutboxMutation[],
  mutationId: string,
): OutboxMutation[] {
  return queue.filter((item) => item.id !== mutationId);
}

export function computeHybridSyncSummary(params: {
  isOnline: boolean;
  serverReachable: boolean;
  isAuthenticated: boolean;
  syncPluginEnabled: boolean;
  offlinePluginEnabled: boolean;
  syncingServer: boolean;
  syncingCloud: boolean;
  pendingOutbox: OutboxMutation[];
  lastLocalSavedAt: string | null;
  lastServerSyncedAt: string | null;
  lastCloudSyncedAt: string | null;
}): HybridSyncSummary {
  const serverQueued = params.pendingOutbox.filter((m) => m.target === 'server').length;
  const cloudQueued = params.pendingOutbox.filter((m) => m.target === 'cloud').length;

  const localStatus = {
    tier: 'local' as const,
    label: 'Local + IndexedDB',
    state: 'active' as const,
    detail: params.offlinePluginEnabled
      ? 'Cache + motor offline prontos'
      : 'Persistência local ativa',
    lastSyncedAt: params.lastLocalSavedAt,
  };

  let serverState: HybridSyncSummary['tiers']['server']['state'] = 'idle';
  let serverDetail = 'Auto-sync pausado';
  if (!params.syncPluginEnabled) {
    serverState = 'idle';
    serverDetail = 'Plugin Auto-Sync desativado';
  } else if (params.syncingServer) {
    serverState = 'syncing';
    serverDetail = 'Sincronizando servidor...';
  } else if (!params.serverReachable) {
    serverState = serverQueued > 0 ? 'queued' : 'offline';
    serverDetail =
      serverQueued > 0
        ? `Offline · ${serverQueued} na fila`
        : 'Servidor inacessível no momento';
  } else if (serverQueued > 0) {
    serverState = 'queued';
    serverDetail = `${serverQueued} pendência(s) na fila`;
  } else {
    serverState = 'active';
    serverDetail = 'Disco do servidor sincronizado';
  }

  let cloudState: HybridSyncSummary['tiers']['cloud']['state'] = 'idle';
  let cloudDetail = 'Entre com Google para nuvem';
  if (!params.isAuthenticated) {
    cloudState = cloudQueued > 0 ? 'queued' : 'idle';
    cloudDetail = 'Conta Google desconectada';
  } else if (!params.syncPluginEnabled) {
    cloudState = 'idle';
    cloudDetail = 'Plugin Auto-Sync desativado';
  } else if (params.syncingCloud) {
    cloudState = 'syncing';
    cloudDetail = 'Enviando para Firestore...';
  } else if (!params.isOnline) {
    cloudState = 'queued';
    cloudDetail =
      cloudQueued > 0
        ? `Cache offline · ${cloudQueued} aguardando rede`
        : 'Cache offline Firestore ativo';
  } else if (cloudQueued > 0) {
    cloudState = 'queued';
    cloudDetail = `${cloudQueued} pendência(s) na nuvem`;
  } else {
    cloudState = 'active';
    cloudDetail = 'Firestore sincronizado';
  }

  let overallLabel = 'Setup Híbrido Ativo';
  if (!params.isOnline) {
    overallLabel = params.offlinePluginEnabled
      ? 'Modo Offline · Plugins e Cache Ativos'
      : 'Modo Offline · Salvamento Local Ativo';
  } else if (serverState === 'active' && cloudState === 'active') {
    overallLabel = 'Tripla Persistência Ativa (Local + Servidor + Nuvem)';
  } else if (serverState === 'active') {
    overallLabel = 'Local + Servidor Ativo';
  }

  return {
    overallLabel,
    pendingOutboxCount: params.pendingOutbox.length,
    tiers: {
      local: localStatus,
      server: {
        tier: 'server',
        label: 'Servidor Ativo',
        state: serverState,
        detail: serverDetail,
        lastSyncedAt: params.lastServerSyncedAt,
      },
      cloud: {
        tier: 'cloud',
        label: 'Nuvem Firestore',
        state: cloudState,
        detail: cloudDetail,
        lastSyncedAt: params.lastCloudSyncedAt,
      },
    },
  };
}

export function buildSetupBundle(params: {
  files: WorkspaceFile[];
  activeFilePath: string;
  openedFolderName: string | null;
  memory: ProjectMemory;
  permissions: AutonomousPermissions;
  visualSettings: VisualEnvironmentSettings;
  customProviders: AIProvider[];
  sessions: CodingSession[];
  knowledgeDocs?: PdfKnowledgeDoc[];
}): PersistedSetupBundle {
  return {
    format: 'dragao-azul-setup-v1',
    exportedAt: new Date().toISOString(),
    appName: 'DRAGÃO AZUL - BLUE',
    files: params.files,
    activeFilePath: params.activeFilePath,
    openedFolderName: params.openedFolderName,
    memory: params.memory,
    permissions: params.permissions,
    visualSettings: params.visualSettings,
    customProviders: params.customProviders,
    sessions: params.sessions.slice(0, 20),
    knowledgeDocs: (params.knowledgeDocs || []).slice(0, 20),
  };
}

export function parseSetupBundle(rawJson: string): PersistedSetupBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('O arquivo de setup não contém JSON válido.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato inválido de setup DRAGÃO AZUL.');
  }

  const obj = parsed as Partial<PersistedSetupBundle>;
  if (obj.format !== 'dragao-azul-setup-v1') {
    throw new Error('Versão incompatível: esperado formato dragao-azul-setup-v1.');
  }
  if (!Array.isArray(obj.files) || obj.files.length === 0) {
    throw new Error('O backup de setup não possui arquivos do workspace.');
  }

  const validFiles: WorkspaceFile[] = obj.files
    .filter(
      (f): f is WorkspaceFile =>
        Boolean(f && typeof f.path === 'string' && typeof f.content === 'string'),
    )
    .map((f, idx) => ({
      id: typeof f.id === 'string' && f.id.trim() ? f.id : `restored_${idx}`,
      path: f.path,
      language: typeof f.language === 'string' && f.language ? f.language : 'TypeScript',
      content: f.content,
    }));

  if (validFiles.length === 0) {
    throw new Error('Nenhum arquivo válido encontrado no backup.');
  }

  return {
    format: 'dragao-azul-setup-v1',
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    appName: typeof obj.appName === 'string' ? obj.appName : 'DRAGÃO AZUL - BLUE',
    files: validFiles,
    activeFilePath:
      typeof obj.activeFilePath === 'string' ? obj.activeFilePath : validFiles[0].path,
    openedFolderName: typeof obj.openedFolderName === 'string' ? obj.openedFolderName : null,
    memory: obj.memory as ProjectMemory,
    permissions: obj.permissions as AutonomousPermissions,
    visualSettings: obj.visualSettings as VisualEnvironmentSettings,
    customProviders: Array.isArray(obj.customProviders) ? obj.customProviders : [],
    sessions: Array.isArray(obj.sessions) ? obj.sessions : [],
    knowledgeDocs: Array.isArray(obj.knowledgeDocs) ? obj.knowledgeDocs : [],
  };
}
