import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const DEEPWORKS_VERSION = '1.0.0';
export const PROJECT_ROOT = path.resolve(HERE, '..', '..');

export const DATA_DIR = path.join(PROJECT_ROOT, '.deepworks');
export const RUNS_DIR = path.join(DATA_DIR, 'runs');
export const LOGS_DIR = path.join(DATA_DIR, 'logs');
export const LOCKS_DIR = path.join(DATA_DIR, 'locks');

const localAppData =
  process.env.LOCALAPPDATA && process.env.LOCALAPPDATA.trim()
    ? process.env.LOCALAPPDATA
    : path.join(os.homedir(), 'AppData', 'Local');

/**
 * Sandboxes live outside the project on purpose: copying the project into a
 * subdirectory of itself is invalid (ERR_FS_CP_EINVAL) and would pollute git.
 */
export const SANDBOX_DIR = path.join(localAppData, 'DeepWorks', 'sandbox');

export const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
export const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
export const DAEMON_FILE = path.join(DATA_DIR, 'daemon.json');
export const SELF_PLAN_FILE = path.join(DATA_DIR, 'self-plan.json');
export const DAEMON_LOG_FILE = path.join(LOGS_DIR, 'daemon.log');

export const DAEMON_SCRIPT = path.join(PROJECT_ROOT, 'scripts', 'deepworks-daemon.ts');
export const TSX_CLI = path.join(PROJECT_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
export const TSC_BIN = path.join(PROJECT_ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
export const NODE_EXE = process.execPath;

const appData =
  process.env.APPDATA && process.env.APPDATA.trim()
    ? process.env.APPDATA
    : path.join(os.homedir(), 'AppData', 'Roaming');

export const STARTUP_DIR = path.join(
  appData,
  'Microsoft',
  'Windows',
  'Start Menu',
  'Programs',
  'Startup',
);
export const STARTUP_FILE = path.join(STARTUP_DIR, 'DeepWorks.vbs');
export const DAEMON_CMD_FILE = path.join(PROJECT_ROOT, 'scripts', 'deepworks-daemon.cmd');

let dirsReady: Promise<void> | null = null;

export function ensureDeepWorksDirs(): Promise<void> {
  if (!dirsReady) {
    dirsReady = (async () => {
      await Promise.all([
        fsp.mkdir(DATA_DIR, { recursive: true }),
        fsp.mkdir(RUNS_DIR, { recursive: true }),
        fsp.mkdir(SANDBOX_DIR, { recursive: true }),
        fsp.mkdir(LOGS_DIR, { recursive: true }),
        fsp.mkdir(LOCKS_DIR, { recursive: true }),
      ]);
    })().catch((error) => {
      dirsReady = null;
      throw error;
    });
  }
  return dirsReady;
}

/** Resolves a relative POSIX path inside the project root, rejecting escapes. */
export function resolveInsideProject(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/');
  const full = path.resolve(PROJECT_ROOT, normalized);
  const relative = path.relative(PROJECT_ROOT, full);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Caminho fora do projeto: ${relativePath}`);
  }
  return full;
}

export function toPosixPath(value: string): string {
  return value.split(path.sep).join('/');
}

export async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await fsp.writeFile(tempPath, content, 'utf8');
  await fsp.rename(tempPath, filePath);
}

export async function readTextIfExists(filePath: string): Promise<string | null> {
  try {
    return await fsp.readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
