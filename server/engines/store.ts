import fsp from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  DeepWorksConfig,
  DeepWorksDaemonInfo,
  DeepWorksRun,
  DeepWorksTask,
  DeepWorksTaskKind,
} from '../../src/types/deepworks';
import {
  CONFIG_FILE,
  DAEMON_FILE,
  DAEMON_LOG_FILE,
  DATA_DIR,
  LOCKS_DIR,
  LOGS_DIR,
  RUNS_DIR,
  SELF_PLAN_FILE,
  TASKS_FILE,
  DEEPWORKS_VERSION,
  ensureDeepWorksDirs,
  readTextIfExists,
  sleep,
  writeFileAtomic,
} from './paths';

export const DEEPWORKS_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
] as const;

export const DEFAULT_CONFIG: DeepWorksConfig = {
  autoRun: true,
  autoCommit: true,
  selfDirected: true,
  maxSelfTasksPerDay: 3,
  model: 'gemini-4-hydrogen',
  maxFilesPerRun: 8,
  keepFailedSandbox: true,
};

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function normalizeConfig(raw: unknown): DeepWorksConfig {
  const value = raw && typeof raw === 'object' ? (raw as Partial<DeepWorksConfig>) : {};
  const model = DEEPWORKS_MODELS.includes(value.model as (typeof DEEPWORKS_MODELS)[number])
    ? (value.model as string)
    : DEFAULT_CONFIG.model;
  return {
    autoRun: asBool(value.autoRun, DEFAULT_CONFIG.autoRun),
    autoCommit: asBool(value.autoCommit, DEFAULT_CONFIG.autoCommit),
    selfDirected: asBool(value.selfDirected, DEFAULT_CONFIG.selfDirected),
    maxSelfTasksPerDay: clampInt(
      value.maxSelfTasksPerDay,
      DEFAULT_CONFIG.maxSelfTasksPerDay,
      0,
      20,
    ),
    model,
    maxFilesPerRun: clampInt(value.maxFilesPerRun, DEFAULT_CONFIG.maxFilesPerRun, 1, 12),
    keepFailedSandbox: asBool(value.keepFailedSandbox, DEFAULT_CONFIG.keepFailedSandbox),
  };
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeFileAtomic(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

export async function loadConfig(): Promise<DeepWorksConfig> {
  await ensureDeepWorksDirs();
  const raw = await readJson<unknown>(CONFIG_FILE, null);
  return normalizeConfig(raw);
}

export async function saveConfig(partial: Partial<DeepWorksConfig>): Promise<DeepWorksConfig> {
  await ensureDeepWorksDirs();
  const current = await loadConfig();
  const next = normalizeConfig({ ...current, ...partial });
  await writeJson(CONFIG_FILE, next);
  return next;
}

/* ------------------------------- locks ------------------------------- */

export async function acquireLock(
  name: string,
  options: { staleMs?: number; waitMs?: number } = {},
): Promise<boolean> {
  await ensureDeepWorksDirs();
  const filePath = path.join(LOCKS_DIR, name);
  const staleMs = options.staleMs ?? 120_000;
  const waitMs = options.waitMs ?? 0;
  const deadline = Date.now() + waitMs;

  for (;;) {
    try {
      const handle = await fsp.open(filePath, 'wx');
      await handle.writeFile(JSON.stringify({ pid: process.pid, at: Date.now() }));
      await handle.close();
      return true;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') throw error;
      try {
        const stat = await fsp.stat(filePath);
        if (Date.now() - stat.mtimeMs > staleMs) {
          await fsp.rm(filePath, { force: true });
          continue;
        }
      } catch {
        // lock disappeared between attempts; retry immediately
      }
      if (Date.now() >= deadline) return false;
      await sleep(40);
    }
  }
}

export async function releaseLock(name: string): Promise<void> {
  await fsp.rm(path.join(LOCKS_DIR, name), { force: true }).catch(() => undefined);
}

const RUN_LOCK = 'run.lock';
const TASKS_LOCK = 'tasks.lock';

export async function acquireRunLock(): Promise<boolean> {
  return acquireLock(RUN_LOCK, { staleMs: 20 * 60_000, waitMs: 0 });
}

export async function releaseRunLock(): Promise<void> {
  await releaseLock(RUN_LOCK);
}

/* ------------------------------- tasks ------------------------------- */

async function readTasksFile(): Promise<DeepWorksTask[]> {
  const raw = await readJson<unknown>(TASKS_FILE, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (task): task is DeepWorksTask =>
      Boolean(
        task &&
          typeof task === 'object' &&
          typeof (task as DeepWorksTask).id === 'string' &&
          typeof (task as DeepWorksTask).title === 'string',
      ),
  );
}

function sortTasks(tasks: DeepWorksTask[]): DeepWorksTask[] {
  return tasks.sort((a, b) => {
    if (a.status !== b.status) {
      const order: Record<string, number> = { running: 0, queued: 1, failed: 2, passed: 3, cancelled: 4 };
      return (order[a.status] ?? 9) - (order[b.status] ?? 9);
    }
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export async function listTasks(): Promise<DeepWorksTask[]> {
  await ensureDeepWorksDirs();
  return sortTasks(await readTasksFile());
}

async function mutateTasks<T>(mutator: (tasks: DeepWorksTask[]) => T | Promise<T>): Promise<T> {
  await ensureDeepWorksDirs();
  const ok = await acquireLock(TASKS_LOCK, { staleMs: 20_000, waitMs: 6_000 });
  if (!ok) throw new Error('Fila ocupada por outra operação. Tente novamente em instantes.');
  try {
    const tasks = await readTasksFile();
    const result = await mutator(tasks);
    await writeJson(TASKS_FILE, sortTasks(tasks));
    return result;
  } finally {
    await releaseLock(TASKS_LOCK);
  }
}

export interface CreateTaskOptions {
  title: string;
  prompt: string;
  kind: DeepWorksTaskKind;
  source?: 'user' | 'self';
  priority?: number;
}

export async function createTask(options: CreateTaskOptions): Promise<DeepWorksTask> {
  const now = new Date().toISOString();
  const task: DeepWorksTask = {
    id: `dw_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`,
    title: options.title.trim().slice(0, 140),
    prompt: options.prompt.trim().slice(0, 8_000),
    kind: options.kind,
    source: options.source === 'self' ? 'self' : 'user',
    status: 'queued',
    priority: options.priority ?? (options.source === 'self' ? 0 : 10),
    attempts: 0,
    maxAttempts: 1,
    createdAt: now,
    updatedAt: now,
    runId: null,
    error: null,
  };
  return mutateTasks((tasks) => {
    tasks.push(task);
    return task;
  });
}

export async function updateTask(
  taskId: string,
  patch: Partial<Omit<DeepWorksTask, 'id' | 'createdAt'>>,
): Promise<DeepWorksTask> {
  return mutateTasks((tasks) => {
    const task = tasks.find((item) => item.id === taskId);
    if (!task) throw new Error(`Tarefa não encontrada: ${taskId}`);
    Object.assign(task, patch, { updatedAt: new Date().toISOString() });
    return { ...task };
  });
}

export async function deleteTask(taskId: string): Promise<boolean> {
  return mutateTasks((tasks) => {
    const index = tasks.findIndex((item) => item.id === taskId);
    if (index < 0) return false;
    if (tasks[index].status === 'running') {
      throw new Error('Não é possível excluir uma tarefa em execução.');
    }
    tasks.splice(index, 1);
    return true;
  });
}

export async function requeueTask(taskId: string): Promise<DeepWorksTask> {
  return updateTask(taskId, { status: 'queued', error: null, attempts: 0, runId: null });
}

export async function recoverInterruptedTasks(): Promise<number> {
  const cutoff = Date.now() - 20 * 60_000;
  return mutateTasks((tasks) => {
    let changed = 0;
    for (const task of tasks) {
      if (task.status === 'running' && new Date(task.updatedAt).getTime() < cutoff) {
        task.status = 'failed';
        task.error = 'Execução interrompida (processo encerrado ou travado).';
        task.updatedAt = new Date().toISOString();
        changed += 1;
      }
    }
    return changed;
  });
}

export async function getNextQueuedTask(): Promise<DeepWorksTask | null> {
  const tasks = await listTasks();
  return tasks.find((task) => task.status === 'queued') ?? null;
}

/* -------------------------------- runs -------------------------------- */

export function newRunId(): string {
  return `run_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
}

function isValidRunId(runId: string): boolean {
  return /^run_[a-z0-9_]+$/i.test(runId);
}

export async function saveRun(run: DeepWorksRun): Promise<void> {
  await ensureDeepWorksDirs();
  await writeJson(path.join(RUNS_DIR, `${run.id}.json`), run);
}

export async function getRun(runId: string): Promise<DeepWorksRun | null> {
  if (!isValidRunId(runId)) return null;
  return readJson<DeepWorksRun | null>(path.join(RUNS_DIR, `${runId}.json`), null);
}

export async function listRuns(limit = 15): Promise<DeepWorksRun[]> {
  await ensureDeepWorksDirs();
  let names: string[] = [];
  try {
    names = (await fsp.readdir(RUNS_DIR)).filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
  names.sort().reverse();
  const runs: DeepWorksRun[] = [];
  for (const name of names.slice(0, limit)) {
    const run = await readJson<DeepWorksRun | null>(path.join(RUNS_DIR, name), null);
    if (run && typeof run.id === 'string') runs.push(run);
  }
  return runs;
}

export async function deleteRun(runId: string): Promise<void> {
  if (!isValidRunId(runId)) return;
  await fsp.rm(path.join(RUNS_DIR, `${runId}.json`), { force: true }).catch(() => undefined);
}

function localDateKey(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toDateString();
}

export async function countCommittedRunsToday(): Promise<number> {
  const runs = await listRuns(200);
  const today = new Date().toDateString();
  return runs.filter((run) => run.status === 'committed' && localDateKey(run.startedAt) === today)
    .length;
}

export async function countSelfTasksToday(): Promise<number> {
  const tasks = await listTasks();
  const today = new Date().toDateString();
  return tasks.filter((task) => task.source === 'self' && localDateKey(task.createdAt) === today)
    .length;
}

/* --------------------------- self-directed --------------------------- */

export interface SelfPlanRecord {
  at: string;
  title: string;
}

export async function readLastSelfPlan(): Promise<SelfPlanRecord | null> {
  return readJson<SelfPlanRecord | null>(SELF_PLAN_FILE, null);
}

export async function markSelfPlan(title: string): Promise<void> {
  await writeJson(SELF_PLAN_FILE, { at: new Date().toISOString(), title });
}

/* ------------------------------ heartbeat ---------------------------- */

export async function readHeartbeat(): Promise<DeepWorksDaemonInfo | null> {
  return readJson<DeepWorksDaemonInfo | null>(DAEMON_FILE, null);
}

export async function writeHeartbeat(lastAction?: string): Promise<DeepWorksDaemonInfo> {
  await ensureDeepWorksDirs();
  const now = new Date().toISOString();
  const existing = await readHeartbeat();
  const info: DeepWorksDaemonInfo = {
    pid: process.pid,
    startedAt: existing?.pid === process.pid ? existing.startedAt : now,
    heartbeatAt: now,
    version: DEEPWORKS_VERSION,
    lastAction: lastAction ?? existing?.lastAction ?? 'aguardando',
  };
  await writeJson(DAEMON_FILE, info);
  return info;
}

export async function touchHeartbeat(lastAction: string): Promise<void> {
  await writeHeartbeat(lastAction);
}

export async function clearHeartbeat(): Promise<void> {
  await fsp.rm(DAEMON_FILE, { force: true }).catch(() => undefined);
}

export function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export interface DaemonState {
  info: DeepWorksDaemonInfo | null;
  running: boolean;
}

export async function getDaemonState(): Promise<DaemonState> {
  const info = await readHeartbeat();
  if (!info) return { info: null, running: false };
  const age = Date.now() - new Date(info.heartbeatAt).getTime();
  const running = age >= 0 && age < 30_000 && isPidAlive(info.pid);
  return { info, running };
}

/* -------------------------------- logs ------------------------------- */

let logChain: Promise<void> = Promise.resolve();

export function appendLog(message: string): Promise<void> {
  logChain = logChain
    .then(async () => {
      await ensureDeepWorksDirs();
      try {
        const stat = await fsp.stat(DAEMON_LOG_FILE);
        if (stat.size > 1_500_000) {
          const backup = `${DAEMON_LOG_FILE}.1`;
          await fsp.rm(backup, { force: true });
          await fsp.rename(DAEMON_LOG_FILE, backup);
        }
      } catch {
        // first write
      }
      const stamp = new Date().toISOString();
      await fsp.appendFile(DAEMON_LOG_FILE, `[${stamp}] ${message}\n`, 'utf8');
    })
    .catch(() => undefined);
  return logChain;
}

export async function readLogTail(lines = 120): Promise<string[]> {
  await ensureDeepWorksDirs();
  const raw = await readTextIfExists(DAEMON_LOG_FILE);
  if (!raw) return [];
  const all = raw.split(/\r?\n/).filter(Boolean);
  return all.slice(-Math.max(1, Math.min(500, lines)));
}

export async function resetDeepWorksData(): Promise<void> {
  await ensureDeepWorksDirs();
  await Promise.all([
    writeJson(TASKS_FILE, []),
    fsp.rm(path.join(LOGS_DIR, 'daemon.log'), { force: true }),
    fsp.rm(SELF_PLAN_FILE, { force: true }),
    fsp.rm(path.join(DATA_DIR, 'daemon.json'), { force: true }),
  ]);
}
