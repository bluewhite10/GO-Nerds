export type DeepWorksEngineId = 'architect' | 'core' | 'shield' | 'forge';

export type DeepWorksPhaseStatus = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

export interface DeepWorksPhase {
  engine: DeepWorksEngineId;
  label: string;
  status: DeepWorksPhaseStatus;
  summary: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export type DeepWorksTaskKind = 'auto' | 'component' | 'module' | 'test' | 'docs';

export type DeepWorksTaskStatus = 'queued' | 'running' | 'passed' | 'failed' | 'cancelled';

export interface DeepWorksTask {
  id: string;
  title: string;
  prompt: string;
  kind: DeepWorksTaskKind;
  source: 'user' | 'self';
  status: DeepWorksTaskStatus;
  priority: number;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
  runId: string | null;
  error: string | null;
}

export type DeepWorksRunStatus = 'running' | 'committed' | 'passed' | 'failed' | 'blocked';

export interface DeepWorksFileSummary {
  path: string;
  action: 'create' | 'update';
  summary: string;
  bytes: number;
  preview: string;
}

export interface DeepWorksValidationResult {
  typecheck: boolean;
  tests: boolean;
  durationMs: number;
  typecheckOutput: string;
  testsOutput: string;
}

export interface DeepWorksTokenUsage {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  exactFromProvider: boolean;
}

export interface DeepWorksRun {
  id: string;
  taskId: string;
  taskTitle: string;
  source: 'user' | 'self';
  provider: 'gemini' | 'local';
  model: string;
  status: DeepWorksRunStatus;
  startedAt: string;
  finishedAt: string | null;
  plan: string;
  commitMessage: string;
  commitHash: string | null;
  phases: DeepWorksPhase[];
  files: DeepWorksFileSummary[];
  validation: DeepWorksValidationResult | null;
  error: string | null;
  sandboxPath: string | null;
  tokenUsage: DeepWorksTokenUsage | null;
}

export interface DeepWorksConfig {
  autoRun: boolean;
  autoCommit: boolean;
  selfDirected: boolean;
  maxSelfTasksPerDay: number;
  model: string;
  maxFilesPerRun: number;
  keepFailedSandbox: boolean;
}

export interface DeepWorksDaemonInfo {
  pid: number;
  startedAt: string;
  heartbeatAt: string;
  version: string;
  lastAction: string;
}

export interface DeepWorksStatusCounts {
  queued: number;
  running: number;
  passed: number;
  failed: number;
  total: number;
}

export interface DeepWorksStatus {
  installed: boolean;
  daemonRunning: boolean;
  daemon: DeepWorksDaemonInfo | null;
  config: DeepWorksConfig;
  counts: DeepWorksStatusCounts;
  lastRun: DeepWorksRun | null;
  agentKeyConfigured: boolean;
  projectRoot: string;
  commitsToday: number;
  selfTasksToday: number;
  gitDirty: boolean;
  allowedPaths: string[];
  blockedPaths: string[];
  version: string;
}

export interface DeepWorksSnapshot {
  status: DeepWorksStatus;
  tasks: DeepWorksTask[];
  runs: DeepWorksRun[];
  log: string[];
}

export interface DeepWorksCreateTaskInput {
  title: string;
  prompt: string;
  kind: DeepWorksTaskKind;
}

export interface DeepWorksSelfPlan {
  title: string;
  prompt: string;
  kind: DeepWorksTaskKind;
  rationale: string;
}
