import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BluewhitePortal3D } from './components/BluewhitePortal3D';
import { KodaTopBar } from './components/KodaTopBar';
import { UnifiedMenu } from './components/UnifiedMenu';
import { KodaWorkspace } from './components/KodaWorkspace';
import { CeuGameView } from './components/CeuGameView';
import { EnginesView } from './components/EnginesView';
import { ProgrammingFieldView } from './components/ProgrammingFieldView';
import { AgentsApiView } from './components/AgentsApiView';
import { PlatformView } from './components/PlatformView';
import { WhitecodeView } from './components/WhitecodeView';
import { AiProvidersView } from './components/AiProvidersView';
import { AgentsCatalogView } from './components/AgentsCatalogView';
import { RadarView } from './components/RadarView';
import { DeployHubView } from './components/DeployHubView';
import { PluginsView } from './components/PluginsView';
import { PermissionsView } from './components/PermissionsView';
import { SessionsView } from './components/SessionsView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { TokenHandoffModal } from './components/TokenHandoffModal';
import { PCInstallerModal } from './components/PCInstallerModal';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  openFolderWithNativePicker,
  readFolderFromFileList,
  type OpenedFolderBundle,
} from './utils/folderLoader';
import { runOfflineAgent } from './utils/offlineAgentEngine';
import {
  buildOfflinePdfKnowledgeDoc,
  formatAgentTeamPdfPrompt,
  mergePdfKnowledgeLists,
  sanitizePdfKnowledgeForCloud,
} from './utils/pdfKnowledgeEngine';
import {
  buildSetupBundle,
  computeHybridSyncSummary,
  computeSetupSignature,
  enqueueOutboxMutation,
  mergeWorkspaceSnapshots,
  parseSetupBundle,
  removeOutboxMutation,
} from './utils/offlineSyncEngine';
import {
  loadOutboxFromIndexedDB,
  loadPersistedString,
  loadPortalEnteredPreference,
  loadSnapshotFromIndexedDB,
  PERSISTENCE_KEYS,
  saveOutboxToIndexedDB,
  savePersistedString,
  savePortalEnteredPreference,
  saveSnapshotToIndexedDB,
} from './utils/persistentStorage';
import {
  BUILTIN_PROVIDERS,
  DEFAULT_AUTONOMOUS_PERMISSIONS,
  DRAGAO_DEEP_AGENTS,
  INITIAL_PROJECT_MEMORY,
  STARTER_WORKSPACE_FILES,
} from './data/marketCatalog';
import {
  DEFAULT_VISUAL_SETTINGS,
  FUTURISTIC_THEMES,
  MONO_FONTS,
  UI_FONT_PAIRS,
} from './data/themesAndPlugins';
import {
  deleteFirestorePdfKnowledge,
  deleteFirestoreProvider,
  extractPdfKnowledgeOnServer,
  fetchFirestoreMemory,
  fetchFirestorePdfKnowledge,
  fetchFirestorePermissions,
  fetchFirestoreProviders,
  fetchFirestoreSessions,
  fetchFirestoreVisualSettings,
  fetchFirestoreWorkspace,
  fetchProviderEnvStatus,
  fetchServerStatus,
  fetchServerWorkspaceSnapshot,
  loadLocalCustomProviders,
  loadLocalMemory,
  loadLocalPdfKnowledge,
  loadLocalPermissions,
  loadLocalSessions,
  loadLocalVisualSettings,
  loadLocalWorkspaceFiles,
  orchestrateAgents,
  persistSessionTurn,
  publishLivePreview,
  pushServerWorkspaceSnapshot,
  runRadarNetworkScan,
  saveFirestoreMemory,
  saveFirestorePdfKnowledge,
  saveFirestorePermissions,
  saveFirestoreProvider,
  saveFirestoreVisualSettings,
  saveFirestoreWorkspace,
  saveLocalCustomProviders,
  saveLocalMemory,
  saveLocalPdfKnowledge,
  saveLocalPermissions,
  saveLocalSessions,
  saveLocalVisualSettings,
  saveLocalWorkspaceFiles,
} from './services/kodaService';
import type {
  AIProvider,
  ActionAuditEntry,
  AutonomousPermissions,
  ChatMessage,
  CodingSession,
  DeepAgentSpec,
  FilePatch,
  HandoffTokenRecord,
  HybridSyncSummary,
  KodaView,
  OutboxMutation,
  PdfKnowledgeDoc,
  PersistedWorkspaceSnapshot,
  PreviewPublishResult,
  ProjectMemory,
  RadarScanReport,
  ServerStatusReport,
  VisualEnvironmentSettings,
  WorkspaceFile,
} from './types/koda';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function guessLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TypeScript',
    js: 'JavaScript',
    jsx: 'JavaScript',
    py: 'Python',
    go: 'Go',
    rs: 'Rust',
    md: 'Markdown',
    json: 'JSON',
    css: 'CSS',
  };
  return langMap[ext] || 'TypeScript';
}

function DragaoAzulShell() {
  const { user, authReady } = useAuth();
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<KodaView>('workspace');
  const [workspaceTab, setWorkspaceTab] = useState<
    'editor' | 'diff' | 'preview' | 'knowledge' | 'memory'
  >('editor');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [pcInstallerOpen, setPcInstallerOpen] = useState(false);
  const [showPortal3D, setShowPortal3D] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        savePortalEnteredPreference(true);
        return false;
      }
    }
    return !loadPortalEnteredPreference();
  });
  const [showProgrammingField, setShowProgrammingField] = useState(false);
  const [openedFolderName, setOpenedFolderName] = useState<string | null>(null);
  const [folderNotice, setFolderNotice] = useState<string | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [activeHandoffToken, setActiveHandoffToken] = useState<HandoffTokenRecord | null>(null);
  const [previewInfo, setPreviewInfo] = useState<PreviewPublishResult | null>(() => {
    const raw = loadPersistedString(PERSISTENCE_KEYS.ACTIVE_PREVIEW_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PreviewPublishResult;
    } catch {
      return null;
    }
  });
  const [publishingPreview, setPublishingPreview] = useState(false);

  // Triple Persistence & Server/Cloud Sync States
  const [serverStatus, setServerStatus] = useState<ServerStatusReport | null>(null);
  const [serverReachable, setServerReachable] = useState<boolean>(false);
  const [pendingOutbox, setPendingOutbox] = useState<OutboxMutation[]>([]);
  const [syncingServer, setSyncingServer] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [lastLocalSavedAt, setLastLocalSavedAt] = useState<string | null>(null);
  const [lastServerSyncedAt, setLastServerSyncedAt] = useState<string | null>(null);
  const [lastCloudSyncedAt, setLastCloudSyncedAt] = useState<string | null>(null);
  const [setupStatusBanner, setSetupStatusBanner] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const lastServerSigRef = useRef<string>('');
  const lastCloudSigRef = useRef<string>('');

  // Futuristic Theme, Fonts & Visual Plugins Engine
  const [visualSettings, setVisualSettings] = useState<VisualEnvironmentSettings>(() =>
    loadLocalVisualSettings(DEFAULT_VISUAL_SETTINGS),
  );
  const [lastDarkThemeId, setLastDarkThemeId] = useState<string>('abyssal-blue');

  const activeTheme = useMemo(
    () =>
      FUTURISTIC_THEMES.find((t) => t.id === visualSettings.themeId) ??
      FUTURISTIC_THEMES[0],
    [visualSettings.themeId],
  );
  const darkMode = activeTheme.mode === 'dark';

  const handleUpdateVisualSettings = useCallback((next: VisualEnvironmentSettings) => {
    const targetTheme = FUTURISTIC_THEMES.find((t) => t.id === next.themeId);
    if (targetTheme && targetTheme.mode === 'dark') {
      setLastDarkThemeId(targetTheme.id);
    }
    setVisualSettings(next);
    saveLocalVisualSettings(next);
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    if (darkMode) {
      handleUpdateVisualSettings({ ...visualSettings, themeId: 'bluewhite-sky' });
    } else {
      handleUpdateVisualSettings({
        ...visualSettings,
        themeId: lastDarkThemeId || 'abyssal-blue',
      });
    }
  }, [darkMode, lastDarkThemeId, visualSettings, handleUpdateVisualSettings]);

  // Menu único: abre o Campo de Programação
  useEffect(() => {
    const openField = () => {
      savePortalEnteredPreference(true);
      setShowPortal3D(false);
      setShowProgrammingField(true);
      setActiveView('workspace');
    };
    window.addEventListener('dragao:open-field', openField);
    return () => window.removeEventListener('dragao:open-field', openField);
  }, []);

  // Apply live CSS variables and font families to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (activeTheme.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const p = activeTheme.palette;
    root.style.setProperty('--dragao-bg', p.bg);
    root.style.setProperty('--dragao-surface', p.surface);
    root.style.setProperty('--dragao-surface-alt', p.surfaceAlt);
    root.style.setProperty('--dragao-border', p.border);
    root.style.setProperty('--dragao-accent', p.accent);
    root.style.setProperty('--dragao-accent-soft', p.accentSoft);
    root.style.setProperty('--dragao-accent-glow', p.accentGlow);
    root.style.setProperty('--dragao-text', p.text);
    root.style.setProperty('--dragao-muted', p.muted);

    const uiPair =
      UI_FONT_PAIRS.find((f) => f.id === visualSettings.uiFontPairId) ??
      UI_FONT_PAIRS[0];
    const monoFont =
      MONO_FONTS.find((m) => m.id === visualSettings.monoFontId) ?? MONO_FONTS[0];

    root.style.setProperty('--font-display', uiPair.displayFamily);
    root.style.setProperty('--font-sans', uiPair.bodyFamily);
    root.style.setProperty('--font-mono', monoFont.family);
    root.style.setProperty('--ui-font-scale', String(visualSettings.uiFontScale ?? 1));
    root.style.setProperty('--editor-font-size', `${visualSettings.editorFontSize}px`);
    root.style.setProperty('--editor-line-height', String(visualSettings.editorLineHeight));
    root.style.setProperty(
      '--editor-ligatures',
      visualSettings.codeLigatures === false ? 'none' : 'normal',
    );
    root.style.setProperty('--dragao-grid-opacity', String(visualSettings.gridOpacity));
    root.style.setProperty('--dragao-glass-blur', `${visualSettings.glassBlurPx}px`);
    root.style.setProperty('--dragao-glow-strength', String(visualSettings.glowStrength));
  }, [activeTheme, visualSettings]);

  // Global Ctrl+K / Cmd+K listener when plugin-command-palette is enabled
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        visualSettings.enabledPlugins['plugin-command-palette']
      ) {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visualSettings.enabledPlugins]);

  // Providers & Server Secrets Status
  const [customProviders, setCustomProviders] = useState<AIProvider[]>(() =>
    loadLocalCustomProviders(),
  );
  const [disabledBuiltinIds, setDisabledBuiltinIds] = useState<string[]>([]);
  const [envStatus, setEnvStatus] = useState<Record<string, boolean>>({});

  // Autonomous Permissions, Evolving Memory & Audit Log
  const [permissions, setPermissions] = useState<AutonomousPermissions>(() =>
    loadLocalPermissions(DEFAULT_AUTONOMOUS_PERMISSIONS),
  );
  const [memory, setMemory] = useState<ProjectMemory>(() =>
    loadLocalMemory(INITIAL_PROJECT_MEMORY),
  );
  const [knowledgeDocs, setKnowledgeDocs] = useState<PdfKnowledgeDoc[]>(() =>
    loadLocalPdfKnowledge(),
  );
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [lastFailedPdfFile, setLastFailedPdfFile] = useState<File | null>(null);
  const [auditLog, setAuditLog] = useState<ActionAuditEntry[]>([]);

  const appendAudit = useCallback(
    (kind: ActionAuditEntry['kind'], summary: string) => {
      setAuditLog((prev) => [
        {
          id: makeSafeId('audit'),
          timestamp: new Date().toISOString(),
          kind,
          summary,
        },
        ...prev.slice(0, 49),
      ]);
    },
    [],
  );

  // Radar State
  const [radarReport, setRadarReport] = useState<RadarScanReport | null>(null);
  const [scanningRadar, setScanningRadar] = useState(false);

  // Agent, Model, Mode & Session State
  const [selectedProviderId, setSelectedProviderId] = useState<string>('google-gemini');
  const [selectedModelId, setSelectedModelId] = useState<string>('gemini-4-hydrogen');
  const [selectedAgent, setSelectedAgent] = useState<DeepAgentSpec>(DRAGAO_DEEP_AGENTS[1]);
  const [teamMode, setTeamMode] = useState<boolean>(() => permissions.multiAgentCollaboration);
  const [mode, setMode] = useState<'build' | 'plan'>('build');

  const allProviders = useMemo<AIProvider[]>(() => {
    const builtins = BUILTIN_PROVIDERS.map((p) => ({
      ...p,
      enabled: !disabledBuiltinIds.includes(p.id),
    }));
    return [...builtins, ...customProviders];
  }, [customProviders, disabledBuiltinIds]);

  const refreshEnvStatus = useCallback(async (list: AIProvider[]) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const vars = list.map((p) => p.envVarName).filter((v) => v && v !== 'NONE');
    const status = await fetchProviderEnvStatus(vars);
    setEnvStatus(status);
  }, []);

  const handleScanRadar = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setScanningRadar(true);
    try {
      const report = await runRadarNetworkScan(allProviders);
      setRadarReport(report);
      if (permissions.autoRadarSelect && report.bestNetworkId) {
        const bestNet = report.results.find((r) => r.id === report.bestNetworkId);
        const targetProv = allProviders.find((p) => p.id === report.bestNetworkId);
        if (bestNet && targetProv && targetProv.models.length > 0) {
          setSelectedProviderId(targetProv.id);
          setSelectedModelId(bestNet.recommendedModel || targetProv.models[0].id);
          appendAudit(
            'radar_route',
            `Radar conectou em ${bestNet.name} (${bestNet.latencyMs} ms · score ${bestNet.score}).`,
          );
        }
      }
    } catch {
      // Radar scan failure leaves previous route intact
    } finally {
      setScanningRadar(false);
    }
  }, [allProviders, permissions.autoRadarSelect, appendAudit]);

  useEffect(() => {
    if (!isOnline) return;
    refreshEnvStatus(allProviders);
  }, [allProviders, refreshEnvStatus, isOnline]);

  useEffect(() => {
    if (!isOnline) return;
    handleScanRadar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProviders.length, isOnline]);

  // Load Firestore data when signed in
  useEffect(() => {
    if (!authReady || !user) return;

    fetchFirestoreProviders(user.uid)
      .then((remote) => {
        if (remote.length > 0) {
          setCustomProviders(remote);
          saveLocalCustomProviders(remote);
        }
      })
      .catch(() => {});

    fetchFirestoreSessions(user.uid)
      .then((remoteSessions) => {
        if (remoteSessions.length > 0) {
          setSessions(remoteSessions);
          saveLocalSessions(remoteSessions);
        }
      })
      .catch(() => {});

    fetchFirestoreMemory(user.uid)
      .then((remoteMemory) => {
        if (remoteMemory) {
          setMemory(remoteMemory);
          saveLocalMemory(remoteMemory);
        }
      })
      .catch(() => {});

    fetchFirestorePermissions(user.uid)
      .then((remotePerms) => {
        if (remotePerms) {
          setPermissions(remotePerms);
          saveLocalPermissions(remotePerms);
          setTeamMode(remotePerms.multiAgentCollaboration);
        }
      })
      .catch(() => {});

    fetchFirestoreVisualSettings(user.uid, DEFAULT_VISUAL_SETTINGS)
      .then((remoteVisual) => {
        if (remoteVisual) {
          setVisualSettings(remoteVisual);
          saveLocalVisualSettings(remoteVisual);
        }
      })
      .catch(() => {});

    fetchFirestoreWorkspace(user.uid)
      .then((remoteWorkspace) => {
        if (remoteWorkspace && remoteWorkspace.files.length > 0) {
          setFiles(remoteWorkspace.files);
          const matched = remoteWorkspace.files.find(
            (f) => f.path === remoteWorkspace.activeFilePath,
          );
          if (matched) setActiveFileId(matched.id);
          if (remoteWorkspace.openedFolderName) {
            setOpenedFolderName(remoteWorkspace.openedFolderName);
          }
          setLastCloudSyncedAt(remoteWorkspace.updatedAt);
        }
      })
      .catch(() => {});

    fetchFirestorePdfKnowledge(user.uid)
      .then((remoteDocs) => {
        if (remoteDocs.length > 0) {
          setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, remoteDocs));
        }
      })
      .catch(() => {});
  }, [authReady, user]);

  // Workspace Files
  const [files, setFiles] = useState<WorkspaceFile[]>(() =>
    loadLocalWorkspaceFiles(STARTER_WORKSPACE_FILES),
  );
  const [activeFileId, setActiveFileId] = useState<string>(() => {
    const savedId = loadPersistedString(PERSISTENCE_KEYS.ACTIVE_FILE_ID_KEY);
    const localFiles = loadLocalWorkspaceFiles(STARTER_WORKSPACE_FILES);
    if (savedId && localFiles.some((f) => f.id === savedId)) {
      return savedId;
    }
    return localFiles[0]?.id ?? '';
  });

  useEffect(() => {
    saveLocalWorkspaceFiles(files);
  }, [files]);

  useEffect(() => {
    saveLocalPdfKnowledge(knowledgeDocs);
  }, [knowledgeDocs]);

  useEffect(() => {
    savePersistedString(PERSISTENCE_KEYS.ACTIVE_FILE_ID_KEY, activeFileId || null);
  }, [activeFileId]);

  useEffect(() => {
    savePersistedString(
      PERSISTENCE_KEYS.ACTIVE_PREVIEW_KEY,
      previewInfo ? JSON.stringify(previewInfo) : null,
    );
  }, [previewInfo]);

  const [sessions, setSessions] = useState<CodingSession[]>(() => loadLocalSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const savedSessionId = loadPersistedString(PERSISTENCE_KEYS.ACTIVE_SESSION_ID_KEY);
    return savedSessionId || makeSafeId('sess');
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const savedSessionId = loadPersistedString(PERSISTENCE_KEYS.ACTIVE_SESSION_ID_KEY);
    if (!savedSessionId) return [];
    const saved = loadLocalSessions().find((s) => s.id === savedSessionId);
    return saved?.messages || [];
  });
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    savePersistedString(PERSISTENCE_KEYS.ACTIVE_SESSION_ID_KEY, activeSessionId);
  }, [activeSessionId]);

  const workspaceKey = user?.uid ? `uid_${user.uid}` : 'local_studio_default';
  const activeFileObj = useMemo(
    () => files.find((f) => f.id === activeFileId) ?? files[0] ?? null,
    [files, activeFileId],
  );
  const activeFilePath = activeFileObj?.path || '';

  const buildCurrentSnapshot = useCallback(
    (): PersistedWorkspaceSnapshot => ({
      workspaceKey,
      updatedAt: new Date().toISOString(),
      files,
      activeFilePath,
      openedFolderName,
      memory,
      permissions,
      visualSettings,
      customProviders,
      activeSessionId,
      activePreview: previewInfo,
      knowledgeDocs,
    }),
    [
      workspaceKey,
      files,
      activeFilePath,
      openedFolderName,
      memory,
      permissions,
      visualSettings,
      customProviders,
      activeSessionId,
      previewInfo,
      knowledgeDocs,
    ],
  );

  // Hydrate persistent state on boot from IndexedDB + Active Server + Server Status
  useEffect(() => {
    let cancelled = false;
    async function bootHydrate() {
      const onlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      const [idbSnap, idbOutbox, status, serverSnap] = await Promise.all([
        loadSnapshotFromIndexedDB(),
        loadOutboxFromIndexedDB(),
        onlineNow ? fetchServerStatus() : Promise.resolve(null),
        onlineNow ? fetchServerWorkspaceSnapshot(workspaceKey) : Promise.resolve(null),
      ]);
      if (cancelled) return;

      if (idbOutbox.length > 0) {
        setPendingOutbox(idbOutbox);
      }

      if (status) {
        setServerStatus(status);
        setServerReachable(true);
      } else {
        setServerReachable(false);
      }

      const freshest = mergeWorkspaceSnapshots([idbSnap, serverSnap]);
      if (freshest && !hydratedRef.current) {
        const localRawFiles = localStorage.getItem('dragao_azul_files_v2');
        const localRawVisual = localStorage.getItem('dragao_azul_visual_v2');
        // Apply fresher remote/IndexedDB snapshot if localStorage wasn't populated or server/IDB holds full setup
        if (!localRawFiles || !localRawVisual || idbSnap || serverSnap) {
          if (freshest.files.length > 0) {
            setFiles(freshest.files);
            const matchedFile = freshest.files.find(
              (f) => f.path === freshest.activeFilePath,
            );
            if (matchedFile) setActiveFileId(matchedFile.id);
          }
          if (freshest.openedFolderName !== undefined) {
            setOpenedFolderName(freshest.openedFolderName);
          }
          if (freshest.visualSettings) {
            setVisualSettings((prev) => ({
              ...prev,
              ...freshest.visualSettings,
              enabledPlugins: {
                ...DEFAULT_VISUAL_SETTINGS.enabledPlugins,
                ...(freshest.visualSettings.enabledPlugins || {}),
              },
            }));
          }
          if (freshest.memory) setMemory(freshest.memory);
          if (freshest.permissions) {
            setPermissions(freshest.permissions);
            setTeamMode(freshest.permissions.multiAgentCollaboration);
          }
          if (Array.isArray(freshest.customProviders) && freshest.customProviders.length > 0) {
            setCustomProviders(freshest.customProviders);
          }
          if (Array.isArray(freshest.knowledgeDocs) && freshest.knowledgeDocs.length > 0) {
            setKnowledgeDocs((prev) =>
              mergePdfKnowledgeLists(prev, freshest.knowledgeDocs!),
            );
          }
          if (freshest.activePreview && !previewInfo) {
            setPreviewInfo(freshest.activePreview);
          }
        }
        setLastLocalSavedAt(idbSnap?.updatedAt || freshest.updatedAt);
        if (serverSnap) {
          setLastServerSyncedAt(serverSnap.updatedAt);
        }
      }
      hydratedRef.current = true;
    }
    bootHydrate();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceKey]);

  // Persist IndexedDB snapshot rapidly on any state change
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      const snap = buildCurrentSnapshot();
      saveSnapshotToIndexedDB(snap).then((ok) => {
        if (ok) setLastLocalSavedAt(snap.updatedAt);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [buildCurrentSnapshot]);

  // Persist outbox mutations to IndexedDB
  useEffect(() => {
    saveOutboxToIndexedDB(pendingOutbox);
  }, [pendingOutbox]);

  // Synchronize simultaneously to Active Server & Cloud Firestore when Auto-Sync Triplo plugin is enabled
  const syncPluginEnabled = Boolean(
    visualSettings.enabledPlugins['plugin-hybrid-sync'] ?? true,
  );
  const offlinePluginEnabled = Boolean(
    visualSettings.enabledPlugins['plugin-offline-engine'] ?? true,
  );

  const setupSignature = useMemo(
    () =>
      computeSetupSignature({
        files,
        activeFilePath,
        visualSettings,
        memory,
        permissions,
        customProviders,
        knowledgeDocs,
      }),
    [files, activeFilePath, visualSettings, memory, permissions, customProviders, knowledgeDocs],
  );

  const syncNowToServerAndCloud = useCallback(
    async (force = false) => {
      const snap = buildCurrentSnapshot();
      const sig = computeSetupSignature({
        files: snap.files,
        activeFilePath: snap.activeFilePath,
        visualSettings: snap.visualSettings,
        memory: snap.memory,
        permissions: snap.permissions,
        customProviders: snap.customProviders,
        knowledgeDocs: snap.knowledgeDocs,
      });

      const browserOffline =
        !isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false);

      // 1. Active Node Server Sync
      if (syncPluginEnabled && (force || sig !== lastServerSigRef.current)) {
        if (browserOffline) {
          setServerReachable(false);
          setPendingOutbox((prev) =>
            enqueueOutboxMutation(prev, {
              id: makeSafeId('mut'),
              target: 'server',
              kind: 'workspace_snapshot',
              dedupKey: 'server:workspace_snapshot',
              updatedAt: snap.updatedAt,
              payload: snap,
            }),
          );
        } else {
          setSyncingServer(true);
          const srvRes = await pushServerWorkspaceSnapshot(workspaceKey, snap);
          setSyncingServer(false);
          if (srvRes.ok) {
            lastServerSigRef.current = sig;
            setServerReachable(true);
            setLastServerSyncedAt(srvRes.persistedAt || snap.updatedAt);
            setPendingOutbox((prev) =>
              prev.filter((m) => !(m.target === 'server' && m.kind === 'workspace_snapshot')),
            );
            fetchServerStatus().then((st) => {
              if (st) setServerStatus(st);
            });
          } else {
            setServerReachable(false);
            setPendingOutbox((prev) =>
              enqueueOutboxMutation(prev, {
                id: makeSafeId('mut'),
                target: 'server',
                kind: 'workspace_snapshot',
                dedupKey: 'server:workspace_snapshot',
                updatedAt: snap.updatedAt,
                payload: snap,
              }),
            );
          }
        }
      }

      // 2. Cloud Firestore Sync (when signed in)
      if (user && syncPluginEnabled && (force || sig !== lastCloudSigRef.current)) {
        if (!isOnline) {
          setPendingOutbox((prev) =>
            enqueueOutboxMutation(prev, {
              id: makeSafeId('mut'),
              target: 'cloud',
              kind: 'workspace_snapshot',
              dedupKey: 'cloud:workspace_full',
              updatedAt: snap.updatedAt,
              payload: snap,
            }),
          );
          return;
        }
        setSyncingCloud(true);
        try {
          await Promise.all([
            saveFirestoreVisualSettings(user.uid, snap.visualSettings),
            saveFirestoreWorkspace(
              user.uid,
              snap.files,
              snap.activeFilePath,
              snap.openedFolderName,
            ),
            saveFirestoreMemory(user.uid, snap.memory),
            saveFirestorePermissions(user.uid, snap.permissions),
            ...(snap.knowledgeDocs || [])
              .slice(0, 12)
              .map((docItem) => saveFirestorePdfKnowledge(user.uid, docItem)),
          ]);
          lastCloudSigRef.current = sig;
          setLastCloudSyncedAt(new Date().toISOString());
          setPendingOutbox((prev) => prev.filter((m) => m.target !== 'cloud'));
        } catch {
          setPendingOutbox((prev) =>
            enqueueOutboxMutation(prev, {
              id: makeSafeId('mut'),
              target: 'cloud',
              kind: 'workspace_snapshot',
              dedupKey: 'cloud:workspace_full',
              updatedAt: snap.updatedAt,
              payload: snap,
            }),
          );
        } finally {
          setSyncingCloud(false);
        }
      }
    },
    [buildCurrentSnapshot, syncPluginEnabled, workspaceKey, user, isOnline],
  );

  // Debounced background Server & Cloud sync on workspace/plugin edits
  useEffect(() => {
    if (!hydratedRef.current || !syncPluginEnabled) return;
    if (setupSignature === lastServerSigRef.current && (!user || setupSignature === lastCloudSigRef.current)) {
      return;
    }
    const timer = setTimeout(() => {
      syncNowToServerAndCloud(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [setupSignature, syncPluginEnabled, user, syncNowToServerAndCloud]);

  // Drain queued outbox mutations & check live server status on reconnect or heartbeat
  useEffect(() => {
    const checkAndDrain = async () => {
      if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        setServerReachable(false);
        return;
      }

      const st = await fetchServerStatus();
      if (st) {
        setServerStatus(st);
        setServerReachable(true);
      } else {
        setServerReachable(false);
      }

      if (pendingOutbox.length === 0) return;

      if (st) {
        const srvQueued = pendingOutbox.filter((m) => m.target === 'server');
        for (const mut of srvQueued) {
          const snap = (mut.payload as PersistedWorkspaceSnapshot) || buildCurrentSnapshot();
          const res = await pushServerWorkspaceSnapshot(workspaceKey, snap);
          if (res.ok) {
            setPendingOutbox((prev) => removeOutboxMutation(prev, mut.id));
            setLastServerSyncedAt(res.persistedAt || new Date().toISOString());
          }
        }
      }

      if (isOnline && user) {
        const cloudQueued = pendingOutbox.filter((m) => m.target === 'cloud');
        if (cloudQueued.length > 0) {
          const snap = buildCurrentSnapshot();
          try {
            await Promise.all([
              saveFirestoreVisualSettings(user.uid, snap.visualSettings),
              saveFirestoreWorkspace(
                user.uid,
                snap.files,
                snap.activeFilePath,
                snap.openedFolderName,
              ),
              saveFirestoreMemory(user.uid, snap.memory),
              saveFirestorePermissions(user.uid, snap.permissions),
            ]);
            setLastCloudSyncedAt(new Date().toISOString());
            setPendingOutbox((prev) => prev.filter((m) => m.target !== 'cloud'));
          } catch {
            // Leave queued for next online cycle
          }
        }
      }
    };

    checkAndDrain();
    const interval = setInterval(checkAndDrain, 20000);
    return () => clearInterval(interval);
  }, [isOnline, user, pendingOutbox.length, workspaceKey, buildCurrentSnapshot, pendingOutbox]);

  const hybridSyncSummary = useMemo<HybridSyncSummary>(
    () =>
      computeHybridSyncSummary({
        isOnline,
        serverReachable,
        isAuthenticated: Boolean(user),
        syncPluginEnabled,
        offlinePluginEnabled,
        syncingServer,
        syncingCloud,
        pendingOutbox,
        lastLocalSavedAt,
        lastServerSyncedAt,
        lastCloudSyncedAt,
      }),
    [
      isOnline,
      serverReachable,
      user,
      syncPluginEnabled,
      offlinePluginEnabled,
      syncingServer,
      syncingCloud,
      pendingOutbox,
      lastLocalSavedAt,
      lastServerSyncedAt,
      lastCloudSyncedAt,
    ],
  );

  const handleExportSetupBundle = useCallback(() => {
    const bundle = buildSetupBundle({
      files,
      activeFilePath,
      openedFolderName,
      memory,
      permissions,
      visualSettings,
      customProviders,
      sessions,
      knowledgeDocs,
    });
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dragao-azul-setup-${new Date().toISOString().slice(0, 10)}.dragao-setup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSetupStatusBanner('Backup completo do setup exportado (.dragao-setup.json).');
  }, [
    files,
    activeFilePath,
    openedFolderName,
    memory,
    permissions,
    visualSettings,
    customProviders,
    sessions,
    knowledgeDocs,
  ]);

  const handleImportSetupBundle = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const bundle = parseSetupBundle(raw);
        setFiles(bundle.files);
        saveLocalWorkspaceFiles(bundle.files);
        const target =
          bundle.files.find((f) => f.path === bundle.activeFilePath) ?? bundle.files[0];
        if (target) setActiveFileId(target.id);
        setOpenedFolderName(bundle.openedFolderName);

        if (bundle.memory) {
          setMemory(bundle.memory);
          saveLocalMemory(bundle.memory);
        }
        if (bundle.permissions) {
          setPermissions(bundle.permissions);
          saveLocalPermissions(bundle.permissions);
          setTeamMode(bundle.permissions.multiAgentCollaboration);
        }
        if (bundle.visualSettings) {
          const mergedVisual: VisualEnvironmentSettings = {
            ...DEFAULT_VISUAL_SETTINGS,
            ...bundle.visualSettings,
            enabledPlugins: {
              ...DEFAULT_VISUAL_SETTINGS.enabledPlugins,
              ...(bundle.visualSettings.enabledPlugins || {}),
            },
          };
          setVisualSettings(mergedVisual);
          saveLocalVisualSettings(mergedVisual);
        }
        if (bundle.customProviders.length > 0) {
          setCustomProviders(bundle.customProviders);
          saveLocalCustomProviders(bundle.customProviders);
        }
        if (bundle.sessions.length > 0) {
          setSessions(bundle.sessions);
          saveLocalSessions(bundle.sessions);
        }
        if (Array.isArray(bundle.knowledgeDocs) && bundle.knowledgeDocs.length > 0) {
          setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, bundle.knowledgeDocs!));
        }

        appendAudit(
          'file_created',
          `Setup importado (${bundle.files.length} arquivos) de "${file.name}".`,
        );
        setSetupStatusBanner(
          `Setup restaurado com sucesso (${bundle.files.length} arquivos e plugins ativos).`,
        );
        setTimeout(() => {
          syncNowToServerAndCloud(true);
        }, 250);
      } catch (err) {
        setSetupStatusBanner(
          err instanceof Error ? err.message : 'Falha ao importar setup.',
        );
      }
    },
    [appendAudit, syncNowToServerAndCloud],
  );

  const handleChangePermissions = async (next: AutonomousPermissions) => {
    setPermissions(next);
    setTeamMode(next.multiAgentCollaboration);
    saveLocalPermissions(next);
    if (user) {
      await saveFirestorePermissions(user.uid, next).catch(() => {});
    }
  };

  const handleUpdateMemory = async (next: ProjectMemory) => {
    setMemory(next);
    saveLocalMemory(next);
    if (user) {
      await saveFirestoreMemory(user.uid, next).catch(() => {});
    }
  };

  const handleResetMemory = () => {
    const fresh: ProjectMemory = {
      ...INITIAL_PROJECT_MEMORY,
      updatedAt: new Date().toISOString(),
    };
    handleUpdateMemory(fresh);
  };

  const handleSelectProviderModel = (providerId: string, modelId: string) => {
    setSelectedProviderId(providerId);
    setSelectedModelId(modelId);
    setActiveView('workspace');
  };

  const handleSelectAgent = (agent: DeepAgentSpec) => {
    setSelectedAgent(agent);
    setTeamMode(false);
    setMode(agent.defaultMode);
    setActiveView('workspace');
  };

  const handleActivateTeamMode = () => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
  };

  const handleNewSession = () => {
    setActiveSessionId(makeSafeId('sess'));
    setMessages([]);
    setChatError(null);
    setActiveView('workspace');
  };

  const handleResumeSession = (session: CodingSession) => {
    setActiveSessionId(session.id);
    setSelectedProviderId(session.providerId);
    setSelectedModelId(session.modelId);
    const foundAgent =
      DRAGAO_DEEP_AGENTS.find((a) => a.id === session.agentId) ?? DRAGAO_DEEP_AGENTS[1];
    setSelectedAgent(foundAgent);
    setMode(session.mode);
    setMessages(session.messages);
    setChatError(null);
    setActiveView('workspace');
  };

  const handleDeleteSession = (sessionId: string) => {
    const next = sessions.filter((s) => s.id !== sessionId);
    setSessions(next);
    saveLocalSessions(next);
    if (sessionId === activeSessionId) {
      handleNewSession();
    }
  };

  const handleAddProvider = async (provider: AIProvider) => {
    const next = [...customProviders, provider];
    setCustomProviders(next);
    saveLocalCustomProviders(next);
    if (user) {
      await saveFirestoreProvider(user.uid, provider).catch(() => {});
    }
    const updatedList = [...BUILTIN_PROVIDERS, ...next];
    runRadarNetworkScan(updatedList)
      .then((report) => setRadarReport(report))
      .catch(() => {});
  };

  const handleToggleProvider = async (providerId: string) => {
    const customTarget = customProviders.find((p) => p.id === providerId);
    if (customTarget) {
      const updated: AIProvider = { ...customTarget, enabled: !customTarget.enabled };
      const next = customProviders.map((p) => (p.id === providerId ? updated : p));
      setCustomProviders(next);
      saveLocalCustomProviders(next);
      if (user) {
        await saveFirestoreProvider(user.uid, updated).catch(() => {});
      }
      return;
    }

    setDisabledBuiltinIds((prev) =>
      prev.includes(providerId)
        ? prev.filter((id) => id !== providerId)
        : [...prev, providerId],
    );
  };

  const handleDeleteProvider = async (providerId: string) => {
    const next = customProviders.filter((p) => p.id !== providerId);
    setCustomProviders(next);
    saveLocalCustomProviders(next);
    if (selectedProviderId === providerId) {
      setSelectedProviderId('google-gemini');
      setSelectedModelId('gemini-4-hydrogen');
    }
    if (user) {
      await deleteFirestoreProvider(user.uid, providerId).catch(() => {});
    }
  };

  const applyPatchesToWorkspace = useCallback(
    (patches: FilePatch[], allowCreate: boolean) => {
      if (patches.length === 0) return;

      setFiles((prev) => {
        const nextFiles = [...prev];
        let lastTouchedId: string | null = null;

        for (const patch of patches) {
          const existingIndex = nextFiles.findIndex((f) => f.path === patch.filePath);
          if (existingIndex >= 0) {
            const target = nextFiles[existingIndex];
            nextFiles[existingIndex] = { ...target, content: patch.content };
            lastTouchedId = target.id;
            appendAudit('patch_applied', `Atualizado ${patch.filePath}: ${patch.summary}`);
          } else if (allowCreate || patch.action === 'create') {
            const created: WorkspaceFile = {
              id: makeSafeId('file'),
              path: patch.filePath,
              language: guessLanguage(patch.filePath),
              content: patch.content,
            };
            nextFiles.push(created);
            lastTouchedId = created.id;
            appendAudit('file_created', `Criado ${patch.filePath}: ${patch.summary}`);
          }
        }

        if (lastTouchedId) {
          setActiveFileId(lastTouchedId);
        }
        return nextFiles;
      });
    },
    [appendAudit],
  );

  const handleApplyPatchesManual = (messageId: string, patches: FilePatch[]) => {
    applyPatchesToWorkspace(patches, true);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, patchesApplied: true } : m)),
    );
  };

  const handleSendPrompt = async (
    text: string,
    overrides?: {
      providerIdOverride?: string;
      modelIdOverride?: string;
      teamModeOverride?: boolean;
      handoffOverride?: HandoffTokenRecord | null;
    },
  ) => {
    const effectiveProviderId = overrides?.providerIdOverride ?? selectedProviderId;
    const effectiveModelId = overrides?.modelIdOverride ?? selectedModelId;
    const effectiveTeamMode = overrides?.teamModeOverride ?? teamMode;
    const effectiveHandoff =
      overrides?.handoffOverride !== undefined ? overrides.handoffOverride : activeHandoffToken;

    const provider =
      allProviders.find((p) => p.id === effectiveProviderId) ?? allProviders[0];
    const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setSending(true);
    setChatError(null);

    try {
      let result;
      if (!isOnline && offlinePluginEnabled) {
        result = runOfflineAgent({
          prompt: text,
          mode,
          teamMode: effectiveTeamMode,
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          files,
          activeFilePath: activeFile?.path || '',
          memory,
          allowCreateFiles: permissions.autoCreateFiles,
          knowledgeDocs,
        });
      } else {
        try {
          result = await orchestrateAgents({
            provider,
            modelId: effectiveModelId,
            agentId: selectedAgent.id,
            agentName: selectedAgent.name,
            teamMode: effectiveTeamMode,
            mode,
            messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
            files,
            activeFilePath: activeFile?.path || '',
            projectMemory: memory,
            permissions,
            compactContext: Boolean(visualSettings.compactContextTokens),
            handoffTokenContext: effectiveHandoff?.summaryText,
            knowledgeDocs,
          });
        } catch (networkOrUpstreamErr) {
          const msgLower =
            networkOrUpstreamErr instanceof Error
              ? networkOrUpstreamErr.message.toLowerCase()
              : '';
          const isConnectivityIssue =
            !navigator.onLine ||
            msgLower.includes('failed to fetch') ||
            msgLower.includes('networkerror') ||
            msgLower.includes('load failed') ||
            msgLower.includes('gemini_api_key') ||
            msgLower.includes('provider_key_missing') ||
            msgLower.includes('não está configurada') ||
            msgLower.includes('nao esta configurada');

          if (isConnectivityIssue && offlinePluginEnabled) {
            result = runOfflineAgent({
              prompt: text,
              mode,
              teamMode: effectiveTeamMode,
              agentId: selectedAgent.id,
              agentName: selectedAgent.name,
              files,
              activeFilePath: activeFile?.path || '',
              memory,
              allowCreateFiles: permissions.autoCreateFiles,
              knowledgeDocs,
            });
          } else {
            throw networkOrUpstreamErr;
          }
        }
      }

      if (effectiveHandoff) {
        setActiveHandoffToken(null);
      }

      if (effectiveTeamMode) {
        appendAudit(
          'team_run',
          `Pioneiros DRAGÃO AZUL executados via ${result.routedProviderName} (${result.modelUsed}).`,
        );
      } else if (effectiveHandoff) {
        appendAudit(
          'team_run',
          `Continuação com ${result.routedProviderName} (${result.modelUsed}) usando token ${effectiveHandoff.tokenCode}.`,
        );
      }

      if (result.failoverUsed && result.failoverReason) {
        appendAudit('radar_route', result.failoverReason);
      }

      const eligiblePatches = permissions.autoCreateFiles
        ? result.patches
        : result.patches.filter((p) => p.action !== 'create');

      const shouldAutoApply = permissions.autoApplyPatches && eligiblePatches.length > 0;
      if (shouldAutoApply) {
        applyPatchesToWorkspace(eligiblePatches, permissions.autoCreateFiles);
      }

      if (permissions.autoLearnMemory && result.learnedInsights) {
        const insights = result.learnedInsights;
        const mergeUnique = (base: string[], additions?: string[], max = 16) => {
          const set = new Set(base);
          for (const item of additions || []) {
            if (item && item.trim()) set.add(item.trim());
          }
          return Array.from(set).slice(-max);
        };

        const updatedMemory: ProjectMemory = {
          projectGoal: insights.projectGoal?.trim() || memory.projectGoal,
          stack: mergeUnique(memory.stack, insights.newStack, 16),
          conventions: mergeUnique(memory.conventions, insights.newConventions, 16),
          decisions: mergeUnique(memory.decisions, insights.newDecisions, 24),
          recentChanges: insights.milestoneSummary?.trim()
            ? [...memory.recentChanges, insights.milestoneSummary.trim()].slice(-24)
            : memory.recentChanges,
          updatedAt: new Date().toISOString(),
        };
        handleUpdateMemory(updatedMemory);
        if (insights.milestoneSummary) {
          appendAudit('memory_learned', insights.milestoneSummary);
        }
      }

      const assistantMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        content: result.reply,
        createdAt: new Date().toISOString(),
        agentName: effectiveTeamMode
          ? 'Pioneiros DRAGÃO AZUL (4 Agentes)'
          : effectiveHandoff
            ? `Continuação · ${provider.name}`
            : selectedAgent.shortLabel,
        modelUsed: result.modelUsed,
        providerName: result.routedProviderName,
        failoverUsed: result.failoverUsed,
        mode,
        patches: result.patches,
        patchesApplied: shouldAutoApply,
        agentSteps: result.agentSteps,
        tokenUsage: result.tokenUsage,
        handoffStage: effectiveTeamMode
          ? 'pioneers'
          : effectiveHandoff
            ? 'external-continuation'
            : undefined,
      };

      const finalMessages = [...nextMessages, assistantMsg];
      setMessages(finalMessages);

      const isNewSession = messages.length === 0;
      const updatedSession: CodingSession = {
        id: activeSessionId,
        title: nextMessages[0]?.content.slice(0, 72) || 'Sessão DRAGÃO AZUL',
        providerId: provider.id,
        modelId: result.modelUsed,
        agentId: effectiveTeamMode ? 'team-4' : selectedAgent.id,
        mode,
        updatedAt: new Date().toISOString(),
        messages: finalMessages,
      };

      const mergedSessions = [
        updatedSession,
        ...sessions.filter((s) => s.id !== activeSessionId),
      ];
      setSessions(mergedSessions);
      saveLocalSessions(mergedSessions);

      if (user) {
        persistSessionTurn(
          user.uid,
          updatedSession,
          [userMsg, assistantMsg],
          isNewSession,
        ).catch(() => {});
      }
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Erro ao consultar os agentes DRAGÃO AZUL.';
      setChatError(errorText);
      const errMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        content: errorText,
        createdAt: new Date().toISOString(),
        agentName: effectiveTeamMode ? 'Pioneiros DRAGÃO AZUL' : selectedAgent.shortLabel,
        modelUsed: effectiveModelId,
        providerName: provider.name,
        errorFlag: true,
      };
      setMessages([...nextMessages, errMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleUpdateFileContent = (id: string, content: string) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, content } : f)));
  };

  const handleCreateFile = (path: string, language: string) => {
    const existing = files.find((f) => f.path === path);
    if (existing) {
      setActiveFileId(existing.id);
      return;
    }
    const created: WorkspaceFile = {
      id: makeSafeId('file'),
      path,
      language,
      content: `// ${path}\n`,
    };
    setFiles((prev) => [...prev, created]);
    setActiveFileId(created.id);
  };

  const handleDeleteFile = (id: string) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (id === activeFileId && next[0]) {
        setActiveFileId(next[0].id);
      }
      return next;
    });
  };

  const handleResetFiles = () => {
    setFiles(STARTER_WORKSPACE_FILES);
    setActiveFileId(STARTER_WORKSPACE_FILES[0].id);
    setOpenedFolderName(null);
    setFolderNotice(null);
  };

  const handleCreateOrUpdateFile = (path: string, language: string, content: string) => {
    setFiles((prev) => {
      const idx = prev.findIndex((f) => f.path === path);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], content };
        setActiveFileId(next[idx].id);
        return next;
      }
      const created: WorkspaceFile = {
        id: makeSafeId('file'),
        path,
        language,
        content,
      };
      setActiveFileId(created.id);
      return [...prev, created];
    });
    appendAudit('file_created', `Design tokens salvos em ${path}.`);
  };

  const handlePublishPreview = useCallback(async (): Promise<PreviewPublishResult | null> => {
    setPublishingPreview(true);
    try {
      const result = await publishLivePreview(files, previewInfo?.previewId);
      setPreviewInfo(result);
      appendAudit(
        'radar_route',
        `Prévia ao vivo publicada (${result.fileCount} arquivos) em ${result.previewUrl}.`,
      );
      return result;
    } catch {
      return null;
    } finally {
      setPublishingPreview(false);
    }
  }, [files, previewInfo?.previewId, appendAudit]);

  const handleCreateStarterIndexHtml = useCallback(() => {
    const htmlContent = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Projeto DRAGÃO AZUL - BLUE</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: #040914; color: #f8fafc; }
      main { max-width: 560px; padding: 32px; border-radius: 16px; border: 1px solid rgba(56,189,248,0.35); background: rgba(15,23,42,0.85); }
      h1 { margin: 0 0 8px; font-size: 24px; color: #38bdf8; }
      p { margin: 0 0 18px; color: #cbd5e1; line-height: 1.5; }
      button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
      button:hover { background: #1d4ed8; }
    </style>
  </head>
  <body>
    <main>
      <h1>DRAGÃO AZUL - BLUE · Web Starter</h1>
      <p>Edite este arquivo no Workspace ou peça aos 4 Agentes Pioneiros para evoluir sua aplicação.</p>
      <button type="button" onclick="document.getElementById('status').textContent = 'Interação ativa em ' + new Date().toLocaleTimeString()">Testar interação</button>
      <p id="status" style="margin-top: 14px; font-family: monospace; color: #34d399;"></p>
    </main>
  </body>
</html>
`;
    handleCreateOrUpdateFile('index.html', 'HTML', htmlContent);
  }, []);

  const handleAskPioneersPrepareDeploy = useCallback(() => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    handleSendPrompt(
      'Revise os arquivos atuais, valide tipagem, garanta que exista um index.html pronto para produção e configure os manifestos de deploy necessários.',
      { teamModeOverride: true },
    );
  }, [handleSendPrompt]);

  const handleSwitchToPioneers = () => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    appendAudit('team_run', 'Retomou os 4 Agentes Pioneiros DRAGÃO AZUL.');
  };

  const applyOpenedFolderBundle = useCallback(
    (bundle: OpenedFolderBundle) => {
      if (bundle.files.length === 0) {
        setFolderNotice(
          `Nenhum arquivo de código editável foi encontrado em "${bundle.folderName}".`,
        );
        savePortalEnteredPreference(true);
        setShowPortal3D(false);
        setActiveView('workspace');
        return;
      }
      setFiles(bundle.files);
      setActiveFileId(bundle.files[0]?.id ?? '');
      handleUpdateMemory(bundle.suggestedMemory);
      setOpenedFolderName(bundle.folderName);
      setPreviewInfo(null);
      savePortalEnteredPreference(true);
      setShowPortal3D(false);
      setActiveView('workspace');
      const skippedText =
        bundle.skippedCount > 0 ? ` · ${bundle.skippedCount} ignorados` : '';
      setFolderNotice(
        `Pasta "${bundle.folderName}" aberta (${bundle.files.length} arquivos · Stack: ${bundle.inferredStack.join(', ')}${skippedText}).`,
      );
      appendAudit(
        'file_created',
        `Pasta local "${bundle.folderName}" carregada (${bundle.files.length} arquivos).`,
      );
    },
    [appendAudit],
  );

  const handleTriggerOpenFolder = useCallback(async () => {
    try {
      const bundle = await openFolderWithNativePicker(memory);
      if (bundle) {
        applyOpenedFolderBundle(bundle);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      // Fallback to directory <input webkitdirectory> inside sandboxed iframes or unsupported browsers
    }
    folderInputRef.current?.click();
  }, [memory, applyOpenedFolderBundle]);

  const handleFolderInputChange = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files;
      if (!fileList || fileList.length === 0) return;
      try {
        const bundle = await readFolderFromFileList(fileList, memory);
        applyOpenedFolderBundle(bundle);
      } catch (err) {
        setFolderNotice(
          `Falha ao abrir a pasta: ${err instanceof Error ? err.message : 'erro desconhecido'}`,
        );
      } finally {
        e.target.value = '';
      }
    },
    [memory, applyOpenedFolderBundle],
  );

  const handleContinueOpenedProject = useCallback(() => {
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    const targetName = openedFolderName || 'projeto aberto';
    handleSendPrompt(
      `Analise toda a estrutura da pasta local "${targetName}" (${files.length} arquivos carregados no Workspace), mapeie o que já está implementado e proponha + execute os próximos avanços de código mantendo total compatibilidade com o projeto existente.`,
      { teamModeOverride: true },
    );
  }, [openedFolderName, files.length, handleSendPrompt]);

  const handleSwitchToExternalAI = (
    providerId: string,
    modelId: string,
    handoff: HandoffTokenRecord,
    promptNow?: string,
  ) => {
    setSelectedProviderId(providerId);
    setSelectedModelId(modelId);
    setTeamMode(false);
    setActiveHandoffToken(handoff);
    setActiveView('workspace');
    appendAudit(
      'team_run',
      `Passou o bastão dos Pioneiros para ${providerId} (${modelId}) via ${handoff.tokenCode}.`,
    );
    if (promptNow) {
      handleSendPrompt(promptNow, {
        providerIdOverride: providerId,
        modelIdOverride: modelId,
        teamModeOverride: false,
        handoffOverride: handoff,
      });
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const commaIdx = res.indexOf(',');
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      };
      reader.onerror = () => reject(new Error(`Falha ao ler "${file.name}".`));
      reader.readAsDataURL(file);
    });

  const handleFallbackLocalPdfExtract = useCallback(
    async (file: File) => {
      setUploadingPdf(true);
      setPdfError(null);
      setLastFailedPdfFile(null);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const docItem = sanitizePdfKnowledgeForCloud(
          buildOfflinePdfKnowledgeDoc(file.name, file.size, bytes),
        );
        setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, [docItem]));
        appendAudit(
          'memory_learned',
          `PDF "${docItem.title}" lido localmente para os 4 agentes.`,
        );
        if (user && isOnline) {
          saveFirestorePdfKnowledge(user.uid, docItem).catch(() => {});
        }
      } catch (err) {
        setPdfError(
          err instanceof Error ? err.message : `Não foi possível extrair "${file.name}".`,
        );
      } finally {
        setUploadingPdf(false);
      }
    },
    [appendAudit, isOnline, user],
  );

  const handleUploadPdfs = useCallback(
    async (inputFiles: FileList | File[]) => {
      const list = Array.from(inputFiles).filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
      );
      if (list.length === 0) {
        setPdfError('Selecione ao menos um arquivo .pdf válido.');
        return;
      }

      setUploadingPdf(true);
      setPdfError(null);
      setLastFailedPdfFile(null);

      try {
        for (const file of list) {
          if (file.size > 10 * 1024 * 1024) {
            throw new Error(`O arquivo "${file.name}" excede o limite de 10 MB por PDF.`);
          }

          const browserOffline =
            !isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false);

          if (browserOffline) {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const offlineDoc = sanitizePdfKnowledgeForCloud(
              buildOfflinePdfKnowledgeDoc(file.name, file.size, bytes),
            );
            setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, [offlineDoc]));
            appendAudit(
              'memory_learned',
              `PDF "${offlineDoc.title}" carregado offline para os 4 agentes.`,
            );
            continue;
          }

          try {
            const base64Data = await readFileAsBase64(file);
            const extracted = await extractPdfKnowledgeOnServer({
              fileName: file.name,
              sizeBytes: file.size,
              base64Data,
            });
            setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, [extracted]));
            appendAudit(
              'memory_learned',
              `PDF "${extracted.title}" absorvido pelos 4 agentes via Gemini.`,
            );
            if (user) {
              saveFirestorePdfKnowledge(user.uid, extracted).catch(() => {});
            }
          } catch (err) {
            const msgLower = err instanceof Error ? err.message.toLowerCase() : '';
            const isConnectivityIssue =
              !navigator.onLine ||
              msgLower.includes('failed to fetch') ||
              msgLower.includes('networkerror') ||
              msgLower.includes('load failed');

            if (isConnectivityIssue && offlinePluginEnabled) {
              const bytes = new Uint8Array(await file.arrayBuffer());
              const offlineDoc = sanitizePdfKnowledgeForCloud(
                buildOfflinePdfKnowledgeDoc(file.name, file.size, bytes),
              );
              setKnowledgeDocs((prev) => mergePdfKnowledgeLists(prev, [offlineDoc]));
              appendAudit(
                'memory_learned',
                `PDF "${offlineDoc.title}" carregado em fallback de conectividade.`,
              );
            } else {
              setLastFailedPdfFile(file);
              throw err;
            }
          }
        }
      } catch (err) {
        setPdfError(
          err instanceof Error ? err.message : 'Erro ao processar arquivo PDF.',
        );
      } finally {
        setUploadingPdf(false);
      }
    },
    [appendAudit, isOnline, offlinePluginEnabled, user],
  );

  const handleTogglePdfDoc = useCallback(
    (id: string) => {
      setKnowledgeDocs((prev) => {
        const next = prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d));
        const toggled = next.find((d) => d.id === id);
        if (toggled && user && isOnline) {
          saveFirestorePdfKnowledge(user.uid, toggled).catch(() => {});
        }
        return next;
      });
    },
    [isOnline, user],
  );

  const handleDeletePdfDoc = useCallback(
    (id: string) => {
      setKnowledgeDocs((prev) => prev.filter((d) => d.id !== id));
      if (user && isOnline) {
        deleteFirestorePdfKnowledge(user.uid, id).catch(() => {});
      }
    },
    [isOnline, user],
  );

  const handleApplyPdfIdeasWithTeam = useCallback(() => {
    const prompt = formatAgentTeamPdfPrompt(knowledgeDocs);
    if (!prompt) return;
    setTeamMode(true);
    setMode('build');
    setActiveView('workspace');
    handleSendPrompt(prompt, { teamModeOverride: true });
  }, [knowledgeDocs, handleSendPrompt]);

  return (
    <div
      className={`dragao-shell flex flex-col ${
        !showPortal3D && activeView === 'workspace' ? 'lg:h-screen lg:overflow-hidden' : ''
      }`}
      data-plugin-grid={String(Boolean(visualSettings.enabledPlugins['plugin-grid-canvas']))}
      data-plugin-glass={String(Boolean(visualSettings.enabledPlugins['plugin-obsidian-glass']))}
      data-plugin-glow={String(Boolean(visualSettings.enabledPlugins['plugin-luminous-edges']))}
      data-plugin-zen={String(Boolean(visualSettings.enabledPlugins['plugin-zen-contrast']))}
    >
      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={handleFolderInputChange}
        className="hidden"
        aria-hidden="true"
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
      />

      {showPortal3D ? (
        <BluewhitePortal3D
          onEnterWorkspace={() => {
            savePortalEnteredPreference(true);
            setShowPortal3D(false);
            setShowProgrammingField(true);
          }}
          onOpenFolderFromPortal={handleTriggerOpenFolder}
          onOpenPCInstaller={() => setPcInstallerOpen(true)}
        />
      ) : showProgrammingField ? (
        <ProgrammingFieldView
          onEnterEmpty={() => {
            setShowProgrammingField(false);
            setFiles([]);
            setActiveFileId('');
            setActiveView('workspace');
            setWorkspaceTab('editor');
          }}
          onOpenFolder={() => {
            setShowProgrammingField(false);
            setActiveView('workspace');
            setWorkspaceTab('editor');
          }}
          onAskAgent={(prompt) => {
            setShowProgrammingField(false);
            setActiveView('workspace');
            setWorkspaceTab('editor');
            handleSendPrompt(prompt);
          }}
          onCommandOutono={(command) => {
            setShowProgrammingField(false);
            setActiveView('agents-api');
            setFolderNotice(`OUTONO recebeu: ${command}`);
          }}
          recentProjects={[]}
          onPickProject={() => {
            setShowProgrammingField(false);
            setActiveView('workspace');
            setWorkspaceTab('editor');
          }}
        />
      ) : (
        <>
          <UnifiedMenu
            activeView={activeView}
            onNavigate={setActiveView}
            onNewSession={handleNewSession}
            onOpenFolder={handleTriggerOpenFolder}
          />

          {!isOnline && (
            <div className="px-5 py-2 border-b border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>
                Modo offline ativo — edição local, cache IndexedDB, plugins ativos e Motor Offline operando; sincronização com servidor e nuvem retomará ao reconectar.
              </span>
            </div>
          )}

          {activeView === 'workspace' && (
            <KodaWorkspace
              files={files}
              activeFileId={activeFileId}
              onSelectFile={setActiveFileId}
              onUpdateFileContent={handleUpdateFileContent}
              onCreateFile={handleCreateFile}
              onDeleteFile={handleDeleteFile}
              onResetFiles={handleResetFiles}
              providers={allProviders}
              envStatus={envStatus}
              radarReport={radarReport}
              selectedProviderId={selectedProviderId}
              selectedModelId={selectedModelId}
              onSelectProviderModel={handleSelectProviderModel}
              selectedAgent={selectedAgent}
              onSelectAgent={handleSelectAgent}
              teamMode={teamMode}
              onToggleTeamMode={setTeamMode}
              mode={mode}
              onChangeMode={setMode}
              messages={messages}
              sessionsCount={sessions.length}
              sending={sending}
              errorMsg={chatError}
              onSendPrompt={handleSendPrompt}
              onApplyPatches={handleApplyPatchesManual}
              onOpenRadar={() => setActiveView('radar')}
              onOpenPermissions={() => setActiveView('permissions')}
              onOpenPlugins={() => setActiveView('plugins')}
              onOpenSessions={() => setActiveView('sessions')}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenTokenStudio={() => setTokenModalOpen(true)}
              onOpenDeployHub={() => setActiveView('deploy')}
              onOpenPCInstaller={() => setPcInstallerOpen(true)}
              onCreateStarterIndexHtml={handleCreateStarterIndexHtml}
              previewInfo={previewInfo}
              publishingPreview={publishingPreview}
              onPublishPreview={handlePublishPreview}
              activeHandoffToken={activeHandoffToken}
              onClearHandoffToken={() => setActiveHandoffToken(null)}
              onSwitchToPioneers={handleSwitchToPioneers}
              memory={memory}
              onUpdateMemory={handleUpdateMemory}
              onResetMemory={handleResetMemory}
              permissions={permissions}
              visualSettings={visualSettings}
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              openedFolderName={openedFolderName}
              folderNotice={folderNotice}
              onDismissFolderNotice={() => setFolderNotice(null)}
              onTriggerOpenFolder={handleTriggerOpenFolder}
              onOpenBluewhitePortal={() => {
                savePortalEnteredPreference(false);
                setShowPortal3D(true);
              }}
              onContinueOpenedProject={handleContinueOpenedProject}
              isOnline={isOnline}
              hybridSyncSummary={hybridSyncSummary}
              serverStatus={serverStatus}
              syncingNow={syncingServer || syncingCloud}
              onSyncNow={() => {
                syncNowToServerAndCloud(true);
              }}
              centerTab={workspaceTab}
              onChangeCenterTab={setWorkspaceTab}
              knowledgeDocs={knowledgeDocs}
              uploadingPdf={uploadingPdf}
              pdfError={pdfError}
              lastFailedPdfFile={lastFailedPdfFile}
              onUploadPdfs={handleUploadPdfs}
              onFallbackLocalPdfExtract={handleFallbackLocalPdfExtract}
              onTogglePdfDoc={handleTogglePdfDoc}
              onDeletePdfDoc={handleDeletePdfDoc}
              onApplyPdfIdeasWithTeam={handleApplyPdfIdeasWithTeam}
            />
          )}

          {activeView === 'game' && <CeuGameView />}

          {activeView === 'engines' && <EnginesView />}

          {activeView === 'agents-api' && <AgentsApiView />}

          {activeView === 'platform' && <PlatformView />}

          {activeView === 'whitecode' && <WhitecodeView />}

          {activeView === 'ai' && <AiProvidersView />}

          {activeView === 'agents' && (
            <AgentsCatalogView
              providers={allProviders}
              envStatus={envStatus}
              selectedProviderId={selectedProviderId}
              selectedModelId={selectedModelId}
              selectedAgentId={selectedAgent.id}
              teamMode={teamMode}
              activePdfCount={knowledgeDocs.filter((d) => d.enabled).length}
              totalPdfCount={knowledgeDocs.length}
              onSelectAgent={handleSelectAgent}
              onActivateTeamMode={handleActivateTeamMode}
              onSelectModel={handleSelectProviderModel}
              onOpenRadar={() => setActiveView('radar')}
              onOpenPdfKnowledge={() => {
                setActiveView('workspace');
                setWorkspaceTab('knowledge');
              }}
            />
          )}

          {activeView === 'radar' && (
            <RadarView
              providers={allProviders}
              envStatus={envStatus}
              radarReport={radarReport}
              scanningRadar={scanningRadar}
              autoRadarSelect={permissions.autoRadarSelect}
              selectedProviderId={selectedProviderId}
              onScanRadar={handleScanRadar}
              onToggleAutoRadarSelect={(val) =>
                handleChangePermissions({ ...permissions, autoRadarSelect: val })
              }
              onAddProvider={handleAddProvider}
              onToggleProvider={handleToggleProvider}
              onDeleteProvider={handleDeleteProvider}
              onSelectProviderModel={handleSelectProviderModel}
            />
          )}

          {activeView === 'deploy' && (
            <DeployHubView
              files={files}
              previewInfo={previewInfo}
              publishingPreview={publishingPreview}
              onPublishPreview={handlePublishPreview}
              onCreateStarterIndexHtml={handleCreateStarterIndexHtml}
              onCreateOrUpdateFile={handleCreateOrUpdateFile}
              onOpenPCInstaller={() => setPcInstallerOpen(true)}
              onAskPioneersPrepareDeploy={handleAskPioneersPrepareDeploy}
            />
          )}

          {activeView === 'plugins' && (
            <PluginsView
              settings={visualSettings}
              onChangeSettings={handleUpdateVisualSettings}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenTokenStudio={() => setTokenModalOpen(true)}
              hybridSyncSummary={hybridSyncSummary}
              serverStatus={serverStatus}
              syncingNow={syncingServer || syncingCloud}
              onSyncNow={() => {
                syncNowToServerAndCloud(true);
              }}
              onExportSetupBundle={handleExportSetupBundle}
              onImportSetupBundle={handleImportSetupBundle}
              setupStatusBanner={setupStatusBanner}
            />
          )}

          {activeView === 'permissions' && (
            <PermissionsView
              permissions={permissions}
              auditLog={auditLog}
              onChangePermissions={handleChangePermissions}
              onClearAuditLog={() => setAuditLog([])}
            />
          )}

          {activeView === 'sessions' && (
            <SessionsView
              sessions={sessions}
              activeSessionId={activeSessionId}
              onResumeSession={handleResumeSession}
              onDeleteSession={handleDeleteSession}
              onNewSession={handleNewSession}
            />
          )}
        </>
      )}

      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        files={files}
        visualSettings={visualSettings}
        onUpdateVisualSettings={handleUpdateVisualSettings}
        onSelectFile={setActiveFileId}
        onNavigate={setActiveView}
        onScanRadar={handleScanRadar}
        onActivateTeamMode={handleActivateTeamMode}
        onNewSession={handleNewSession}
        onOpenTokenStudio={() => setTokenModalOpen(true)}
        onOpenPCInstaller={() => setPcInstallerOpen(true)}
        onTriggerOpenFolder={handleTriggerOpenFolder}
        onOpenBluewhitePortal={() => {
          savePortalEnteredPreference(false);
          setShowPortal3D(true);
        }}
      />

      <TokenHandoffModal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        files={files}
        memory={memory}
        messages={messages}
        providers={allProviders}
        envStatus={envStatus}
        selectedProviderId={selectedProviderId}
        selectedModelId={selectedModelId}
        teamMode={teamMode}
        visualSettings={visualSettings}
        activeHandoffToken={activeHandoffToken}
        onSetActiveHandoffToken={setActiveHandoffToken}
        onUpdateVisualSettings={handleUpdateVisualSettings}
        onCreateOrUpdateFile={handleCreateOrUpdateFile}
        onSwitchToExternalAI={handleSwitchToExternalAI}
        onSwitchToPioneers={handleSwitchToPioneers}
      />

      <PCInstallerModal
        open={pcInstallerOpen}
        onClose={() => setPcInstallerOpen(false)}
        files={files}
        onExportSetupBundle={handleExportSetupBundle}
        onImportSetupBundle={handleImportSetupBundle}
        setupStatusBanner={setupStatusBanner}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DragaoAzulShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
