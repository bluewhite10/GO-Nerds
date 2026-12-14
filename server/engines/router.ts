import { Router } from 'express';
import { spawn } from 'node:child_process';
import type {
  DeepWorksConfig,
  DeepWorksSnapshot,
  DeepWorksStatus,
  DeepWorksTaskKind,
} from '../../src/types/deepworks';
import {
  DEEPWORKS_ALLOWED_PREFIXES,
  DEEPWORKS_BLOCKED_PATHS,
  DEEPWORKS_BLOCKED_PREFIXES,
} from '../../src/utils/deepworksSafety';
import { isGeminiKeyConfigured } from './env';
import { isGitDirty } from './git';
import {
  DAEMON_SCRIPT,
  NODE_EXE,
  PROJECT_ROOT,
  TSX_CLI,
  ensureDeepWorksDirs,
} from './paths';
import {
  appendLog,
  createTask,
  deleteTask,
  getDaemonState,
  getRun,
  listRuns,
  listTasks,
  loadConfig,
  readLogTail,
  requeueTask,
  saveConfig,
} from './store';
import {
  daemonActionState,
  installDaemon,
  isInstalled,
  startDaemon,
  stopDaemon,
  uninstallDaemon,
} from './installer';

const TASK_KINDS: DeepWorksTaskKind[] = ['auto', 'component', 'module', 'test', 'docs'];

const router = Router();

function isLoopback(req: { ip?: string; socket?: { remoteAddress?: string } }): boolean {
  const ip = req.ip || req.socket?.remoteAddress || '';
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip === '::ffff:127.0.0.1' ||
    ip === 'localhost'
  );
}

/** Mutating routes are local-only unless DEEPWORKS_API_TOKEN is configured. */
router.use((req, res, next) => {
  if (req.method === 'GET') return next();
  if (isLoopback(req)) return next();
  const configured = process.env.DEEPWORKS_API_TOKEN?.trim();
  if (configured && req.get('x-deepworks-token') === configured) return next();
  res.status(403).json({
    ok: false,
    error: 'REMOTE_DISABLED',
    message: 'Controle remoto do DeepWorks desativado. Execute a partir deste computador.',
  });
});

function triggerOneShot(): void {
  try {
    const child = spawn(NODE_EXE, [TSX_CLI, DAEMON_SCRIPT, '--once'], {
      cwd: PROJECT_ROOT,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: process.env,
    });
    child.unref();
  } catch {
    // the daemon loop will pick the task up if it is running
  }
}

let dirtyCache = { value: false, at: 0 };

async function cachedGitDirty(): Promise<boolean> {
  if (Date.now() - dirtyCache.at < 20_000) return dirtyCache.value;
  const value = await isGitDirty().catch(() => false);
  dirtyCache = { value, at: Date.now() };
  return value;
}

async function buildSnapshot(): Promise<DeepWorksSnapshot> {
  await ensureDeepWorksDirs();
  const [tasks, runs, config, daemon, installed, log, gitDirty, agentKeyConfigured] =
    await Promise.all([
      listTasks(),
      listRuns(40),
      loadConfig(),
      getDaemonState(),
      isInstalled(),
      readLogTail(100),
      cachedGitDirty(),
      Promise.resolve(isGeminiKeyConfigured()),
    ]);

  const counts = {
    queued: tasks.filter((task) => task.status === 'queued').length,
    running: tasks.filter((task) => task.status === 'running').length,
    passed: tasks.filter((task) => task.status === 'passed').length,
    failed: tasks.filter((task) => task.status === 'failed').length,
    total: tasks.length,
  };

  const today = new Date().toDateString();
  const selfTasksToday = tasks.filter(
    (task) => task.source === 'self' && new Date(task.createdAt).toDateString() === today,
  ).length;
  const commitsToday = runs.filter(
    (run) => run.status === 'committed' && new Date(run.startedAt).toDateString() === today,
  ).length;

  const status: DeepWorksStatus = {
    installed,
    daemonRunning: daemon.running,
    daemon: daemon.info,
    config,
    counts,
    lastRun: runs[0] ?? null,
    agentKeyConfigured,
    projectRoot: PROJECT_ROOT,
    commitsToday,
    selfTasksToday,
    gitDirty,
    allowedPaths: [...DEEPWORKS_ALLOWED_PREFIXES],
    blockedPaths: [...DEEPWORKS_BLOCKED_PATHS, ...DEEPWORKS_BLOCKED_PREFIXES],
    version: '1.0.0',
  };

  return { status, tasks, runs, log };
}

function errorResponse(res: import('express').Response, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  res.status(500).json({ ok: false, error: 'DEEPWORKS_ERROR', message });
}

router.get('/snapshot', async (_req, res) => {
  try {
    res.json({ ok: true, ...(await buildSnapshot()) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/status', async (_req, res) => {
  try {
    const snapshot = await buildSnapshot();
    res.json({ ok: true, status: snapshot.status });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/tasks', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const rawKind = typeof body.kind === 'string' ? body.kind : 'auto';
    const kind = TASK_KINDS.includes(rawKind as DeepWorksTaskKind)
      ? (rawKind as DeepWorksTaskKind)
      : null;

    if (title.length < 3 || title.length > 140) {
      res.status(400).json({ ok: false, error: 'INVALID_TITLE', message: 'Título deve ter entre 3 e 140 caracteres.' });
      return;
    }
    if (prompt.length < 10 || prompt.length > 8_000) {
      res.status(400).json({ ok: false, error: 'INVALID_PROMPT', message: 'Instrução deve ter entre 10 e 8000 caracteres.' });
      return;
    }
    if (!kind) {
      res.status(400).json({ ok: false, error: 'INVALID_KIND', message: 'Tipo de tarefa inválido.' });
      return;
    }

    const task = await createTask({ title, prompt, kind, source: 'user', priority: 10 });
    await appendLog(`TAREFA criada pelo usuário: ${task.title} (${task.id})`);

    const [config, daemon] = await Promise.all([loadConfig(), getDaemonState()]);
    const runNow = body.runNow !== false;
    const triggered = runNow && (!daemon.running || !config.autoRun);
    if (triggered) triggerOneShot();

    res.status(201).json({ ok: true, task, triggered });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/tasks/:id/retry', async (req, res) => {
  try {
    const task = await requeueTask(req.params.id);
    await appendLog(`TAREFA reenfileirada: ${task.title}`);
    triggerOneShot();
    res.json({ ok: true, task });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.delete('/tasks/:id', async (req, res) => {
  try {
    const deleted = await deleteTask(req.params.id);
    if (!deleted) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Tarefa não encontrada.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/run', async (_req, res) => {
  try {
    triggerOneShot();
    res.json({ ok: true, message: 'Execução disparada. Acompanhe pelo painel.' });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/config', async (req, res) => {
  try {
    const body = (req.body ?? {}) as Partial<DeepWorksConfig>;
    const config = await saveConfig(body);
    await appendLog(
      `CONFIG atualizada: autoRun=${config.autoRun} autoCommit=${config.autoCommit} selfDirected=${config.selfDirected} modelo=${config.model}`,
    );
    if (config.autoRun && (await isInstalled())) {
      const state = await getDaemonState();
      if (!state.running) await startDaemon();
    }
    res.json({ ok: true, config });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/runs/:id', async (req, res) => {
  try {
    const run = await getRun(req.params.id);
    if (!run) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Execução não encontrada.' });
      return;
    }
    res.json({ ok: true, run });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/log', async (req, res) => {
  try {
    const lines = Math.max(1, Math.min(500, Number(req.query.lines) || 120));
    res.json({ ok: true, lines: await readLogTail(lines) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/daemon/install', async (_req, res) => {
  try {
    const result = await installDaemon();
    res.json({ ok: result.ok, result });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/daemon/start', async (_req, res) => {
  try {
    const result = await startDaemon();
    res.json({ ok: result.ok, result });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/daemon/stop', async (_req, res) => {
  try {
    const result = await stopDaemon();
    res.json({ ok: result.ok, result });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.post('/daemon/uninstall', async (_req, res) => {
  try {
    const result = await uninstallDaemon();
    res.json({ ok: result.ok, result });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/daemon/status', async (_req, res) => {
  try {
    res.json({ ok: true, result: await daemonActionState() });
  } catch (error) {
    errorResponse(res, error);
  }
});

export default router;
