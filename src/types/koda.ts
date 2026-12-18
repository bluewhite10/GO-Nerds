export type ProviderProtocol =
  | 'google-gemini'
  | 'openai-compatible'
  | 'anthropic'
  | 'ollama';

export interface ModelSpec {
  id: string;
  label: string;
  summary: string;
  contextWindow: string;
}

export interface AIProvider {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  envVarName: string;
  enabled: boolean;
  builtIn: boolean;
  models: ModelSpec[];
}

export interface DeepAgentSpec {
  id: string;
  name: string;
  shortLabel: string;
  roleTitle: string;
  stageOrder: number;
  isHouseAgent: boolean;
  description: string;
  capabilities: string[];
  defaultMode: 'build' | 'plan';
  recommendedPrompt: string;
}

export interface WorkspaceFile {
  id: string;
  path: string;
  language: string;
  content: string;
}

export interface FilePatch {
  filePath: string;
  action: 'update' | 'create';
  summary: string;
  content: string;
}

export interface AgentStepLog {
  agentId: string;
  agentName: string;
  roleTitle: string;
  summary: string;
}

export interface ProjectMemory {
  projectGoal: string;
  stack: string[];
  conventions: string[];
  decisions: string[];
  recentChanges: string[];
  updatedAt: string;
}

export interface AutonomousPermissions {
  autoApplyPatches: boolean;
  autoCreateFiles: boolean;
  multiAgentCollaboration: boolean;
  autoRadarSelect: boolean;
  autoRadarFailover: boolean;
  autoLearnMemory: boolean;
}

export interface ActionAuditEntry {
  id: string;
  timestamp: string;
  kind: 'patch_applied' | 'file_created' | 'radar_route' | 'memory_learned' | 'team_run';
  summary: string;
}

export interface RadarNetworkResult {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  reachable: boolean;
  envConfigured: boolean;
  latencyMs: number;
  score: number;
  statusLabel: string;
  recommendedModel: string;
}

export interface RadarScanReport {
  scannedAt: string;
  bestNetworkId: string | null;
  results: RadarNetworkResult[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  agentName?: string;
  modelUsed?: string;
  providerName?: string;
  failoverUsed?: boolean;
  mode?: 'build' | 'plan';
  patches?: FilePatch[];
  patchesApplied?: boolean;
  agentSteps?: AgentStepLog[];
  tokenUsage?: TokenUsageStats;
  handoffStage?: 'pioneers' | 'external-continuation';
  errorFlag?: boolean;
}

export interface CodingSession {
  id: string;
  title: string;
  providerId: string;
  modelId: string;
  agentId: string;
  mode: 'build' | 'plan';
  updatedAt: string;
  messages: ChatMessage[];
}

export type KodaView =
  | 'workspace'
  | 'game'
  | 'engines'
  | 'agents-api'
  | 'platform'
  | 'whitecode'
  | 'ai'
  | 'secrets'
  | 'cloudflare'
  | 'agents'
  | 'radar'
  | 'deploy'
  | 'plugins'
  | 'permissions'
  | 'sessions';

export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  text: string;
  muted: string;
}

export interface FuturisticThemeSpec {
  id: string;
  name: string;
  subtitle: string;
  mode: 'dark' | 'light';
  palette: ThemePalette;
}

export interface UiFontPairSpec {
  id: string;
  name: string;
  styleTag: string;
  displayFamily: string;
  bodyFamily: string;
  sampleHeadline: string;
}

export interface MonoFontSpec {
  id: string;
  name: string;
  family: string;
  description: string;
}

export type PluginCategory = 'estetica' | 'tipografia' | 'produtividade';

export interface VisualPluginSpec {
  id: string;
  name: string;
  category: PluginCategory;
  description: string;
  effectLabel: string;
  hasIntensity?: boolean;
  intensityLabel?: string;
}

export interface VisualEnvironmentSettings {
  themeId: string;
  uiFontPairId: string;
  monoFontId: string;
  editorFontSize: number;
  editorLineHeight: number;
  uiFontScale: number;
  codeLigatures: boolean;
  enabledPlugins: Record<string, boolean>;
  gridOpacity: number;
  glassBlurPx: number;
  glowStrength: number;
  compactContextTokens: boolean;
}

export interface TokenUsageStats {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  savedTokensEstimate: number;
  exactFromProvider: boolean;
}

export interface HandoffTokenRecord {
  tokenCode: string;
  createdAt: string;
  originEngine: string;
  targetGoal: string;
  filesIncluded: string[];
  summaryText: string;
  estimatedTokens: number;
}

export interface CodeSymbolItem {
  name: string;
  kind: 'function' | 'interface' | 'type' | 'class' | 'const' | 'heading';
  line: number;
}

export interface CodeDiagnostic {
  severity: 'error' | 'warning' | 'info';
  line: number;
  message: string;
}

export type DeployTargetId =
  | 'github'
  | 'render'
  | 'cloudflare'
  | 'vercel'
  | 'netlify'
  | 'railway'
  | 'fly';

export interface DeployTargetStatus {
  id: DeployTargetId;
  name: string;
  category: 'git' | 'cloud' | 'edge';
  envVars: string[];
  configured: boolean;
  supportsDirectPush: boolean;
  description: string;
  configFileName: string;
}

export interface DeployPushResult {
  ok: boolean;
  targetId: DeployTargetId;
  status: 'pushed' | 'triggered' | 'manifest_only' | 'error';
  message: string;
  url?: string;
  details?: string[];
  timestamp: string;
}

export interface PreviewPublishResult {
  previewId: string;
  previewUrl: string;
  fileCount: number;
  hasCustomIndexHtml: boolean;
  updatedAt: string;
}

export type SyncTierState = 'active' | 'syncing' | 'queued' | 'offline' | 'idle';

export interface SyncTierStatus {
  tier: 'local' | 'server' | 'cloud';
  label: string;
  state: SyncTierState;
  detail: string;
  lastSyncedAt: string | null;
}

export interface HybridSyncSummary {
  overallLabel: string;
  pendingOutboxCount: number;
  tiers: {
    local: SyncTierStatus;
    server: SyncTierStatus;
    cloud: SyncTierStatus;
  };
}

export interface ServerStatusReport {
  ok: boolean;
  pid: number;
  startedAt: string;
  uptimeSec: number;
  persistedPreviews: number;
  persistedSnapshots: number;
  configuredSecretsCount: number;
  storageDir: string;
  ollamaReachable: boolean;
}

export interface PdfAgentDirectives {
  architect: string;
  core: string;
  shield: string;
  forge: string;
}

export interface PdfKnowledgeDoc {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  enabled: boolean;
  extractionMode: 'gemini-multimodal' | 'offline-text';
  title: string;
  summary: string;
  codingIdeas: string[];
  patternsAndPractices: string[];
  agentDirectives: PdfAgentDirectives;
  suggestedPrompt?: string;
  rawExcerpt: string;
}

export interface PersistedWorkspaceSnapshot {
  workspaceKey: string;
  updatedAt: string;
  files: WorkspaceFile[];
  activeFilePath: string;
  openedFolderName: string | null;
  memory: ProjectMemory;
  permissions: AutonomousPermissions;
  visualSettings: VisualEnvironmentSettings;
  customProviders: AIProvider[];
  knowledgeDocs?: PdfKnowledgeDoc[];
  activeSessionId?: string;
  activePreview?: PreviewPublishResult | null;
}

export interface OutboxMutation {
  id: string;
  target: 'server' | 'cloud';
  kind:
    | 'workspace_snapshot'
    | 'visual_settings'
    | 'project_memory'
    | 'permissions'
    | 'provider';
  dedupKey: string;
  updatedAt: string;
  payload: unknown;
}

export interface PersistedSetupBundle {
  format: 'dragao-azul-setup-v1';
  exportedAt: string;
  appName: string;
  files: WorkspaceFile[];
  activeFilePath: string;
  openedFolderName: string | null;
  memory: ProjectMemory;
  permissions: AutonomousPermissions;
  visualSettings: VisualEnvironmentSettings;
  customProviders: AIProvider[];
  sessions: CodingSession[];
  knowledgeDocs?: PdfKnowledgeDoc[];
}


