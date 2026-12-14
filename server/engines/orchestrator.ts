import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  DeepWorksConfig,
  DeepWorksPhase,
  DeepWorksRun,
  DeepWorksTask,
  DeepWorksTaskKind,
  DeepWorksValidationResult,
} from '../../src/types/deepworks';
import {
  isSelfDirectedKind,
  sanitizeGeneratedFiles,
  type SanitizedGeneratedFile,
} from '../../src/utils/deepworksSafety';
import { isGeminiKeyConfigured } from './env';
import { generateDraftWithGemini, planNextTaskWithGemini } from './gemini';
import { generateDraftLocally } from './local';
import type { GeneratedDraft, ProjectExemplar, ProviderContext } from './providerTypes';
import { applyGeneratedFiles } from './applier';
import { getRecentCommits } from './git';
import {
  PROJECT_ROOT,
  readTextIfExists,
  resolveInsideProject,
  toPosixPath,
} from './paths';
import {
  cleanupSandbox,
  prepareSandbox,
  runTests,
  runTypecheck,
  writeFilesToSandbox,
} from './sandbox';
import {
  acquireRunLock,
  appendLog,
  countSelfTasksToday,
  createTask,
  getNextQueuedTask,
  listRuns,
  listTasks,
  loadConfig,
  markSelfPlan,
  newRunId,
  readLastSelfPlan,
  releaseRunLock,
  saveRun,
  updateTask,
} from './store';

const PHASE_LABELS: Record<DeepWorksPhase['engine'], string> = {
  architect: 'Arquitetura & Plano',
  core: 'Geração de Código',
  shield: 'Sandbox & Typecheck',
  forge: 'Testes & Commit',
};

function createPhases(): DeepWorksPhase[] {
  return (Object.keys(PHASE_LABELS) as DeepWorksPhase['engine'][]).map((engine) => ({
    engine,
    label: PHASE_LABELS[engine],
    status: 'pending',
    summary: 'Aguardando.',
    startedAt: null,
    finishedAt: null,
  }));
}

function markPhase(
  run: DeepWorksRun,
  engine: DeepWorksPhase['engine'],
  status: DeepWorksPhase['status'],
  summary: string,
): void {
  const phase = run.phases.find((item) => item.engine === engine);
  if (!phase) return;
  const now = new Date().toISOString();
  phase.status = status;
  phase.summary = summary.slice(0, 600);
  if (status === 'running' && !phase.startedAt) phase.startedAt = now;
  if (status === 'passed' || status === 'failed' || status === 'skipped') {
    phase.finishedAt = now;
  }
}

function preview(content: string): string {
  return content.length > 1_200 ? `${content.slice(0, 1_200)}\n[...]` : content;
}

function phaseError(run: DeepWorksRun, engine: DeepWorksPhase['engine']): string {
  const phase = run.phases.find((item) => item.engine === engine);
  return phase?.summary ?? 'Falha não detalhada.';
}

/* --------------------------- project context --------------------------- */

const TREE_EXCLUDED = new Set([
  'node_modules',
  '.git',
  'dist',
  'dev-dist',
  '.deepworks',
  '.dragao-azul-data',
  '.aistudio',
  'coverage',
]);

async function buildProjectTree(): Promise<string> {
  const lines: string[] = [];

  const walk = async (directory: string, depth: number): Promise<void> => {
    if (depth > 6 || lines.length >= 260) return;
    let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }> = [];
    try {
      entries = await fsp.readdir(directory, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (lines.length >= 260) return;
      if (entry.name.startsWith('.') || TREE_EXCLUDED.has(entry.name)) continue;
      if (entry.isDirectory() && entry.name === 'generated') {
        // still list generated folders
      }
      const full = path.join(directory, entry.name);
      const relative = toPosixPath(path.relative(PROJECT_ROOT, full));
      if (entry.isDirectory()) {
        lines.push(`${relative}/`);
        await walk(full, depth + 1);
      } else if (entry.isFile()) {
        if (/\.(png|jpg|jpeg|webp|gif|ico|woff2?|map)$/i.test(entry.name)) continue;
        if (entry.name.endsWith('.tsbuildinfo') || entry.name.endsWith('.log')) continue;
        lines.push(relative);
      }
    }
  };

  await walk(PROJECT_ROOT, 0);
  return lines.join('\n');
}

function exemplarCandidates(kind: DeepWorksTaskKind): string[] {
  if (kind === 'component') {
    return ['src/components/PWAInstallButton.tsx', 'src/components/ErrorBoundary.tsx'];
  }
  if (kind === 'test') {
    return ['src/utils/offlineAgentEngine.test.ts', 'src/utils/deepworksSafety.test.ts'];
  }
  if (kind === 'docs') {
    return ['README.md'];
  }
  if (kind === 'module') {
    return ['src/utils/clipboard.ts', 'src/utils/deepworksSafety.ts'];
  }
  return ['src/utils/clipboard.ts', 'src/components/PWAInstallButton.tsx'];
}

async function buildExemplars(kind: DeepWorksTaskKind): Promise<ProjectExemplar[]> {
  const output: ProjectExemplar[] = [];
  for (const relative of exemplarCandidates(kind)) {
    const content = await readTextIfExists(path.join(PROJECT_ROOT, relative));
    if (content) output.push({ path: relative, content: content.slice(0, 4_000) });
  }
  return output;
}

async function buildProviderContext(
  task: DeepWorksTask,
  config: DeepWorksConfig,
): Promise<ProviderContext> {
  const [tree, readme, packageJson, exemplars, recentCommits] = await Promise.all([
    buildProjectTree(),
    readTextIfExists(path.join(PROJECT_ROOT, 'README.md')),
    readTextIfExists(path.join(PROJECT_ROOT, 'package.json')),
    buildExemplars(task.kind),
    getRecentCommits(8),
  ]);
  return {
    task,
    config,
    tree,
    readme: readme ?? '',
    packageJson: packageJson ?? '',
    exemplars,
    recentCommits,
  };
}

/* ------------------------------ execution ------------------------------ */

function newRun(task: DeepWorksTask): DeepWorksRun {
  return {
    id: newRunId(),
    taskId: task.id,
    taskTitle: task.title,
    source: task.source,
    provider: 'local',
    model: '',
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    plan: '',
    commitMessage: '',
    commitHash: null,
    phases: createPhases(),
    files: [],
    validation: null,
    error: null,
    sandboxPath: null,
    tokenUsage: null,
  };
}

async function persist(run: DeepWorksRun): Promise<void> {
  await saveRun(run);
}

async function failRun(
  run: DeepWorksRun,
  task: DeepWorksTask,
  engine: DeepWorksPhase['engine'],
  message: string,
  config: DeepWorksConfig,
): Promise<void> {
  markPhase(run, engine, 'failed', message);
  run.status = 'failed';
  run.error = message.slice(0, 2_000);
  run.finishedAt = new Date().toISOString();
  await persist(run);
  await updateTask(task.id, {
    status: 'failed',
    error: run.error,
    runId: run.id,
    attempts: task.attempts + 1,
  }).catch(() => undefined);
  if (!config.keepFailedSandbox) {
    await cleanupSandbox(run.id);
    run.sandboxPath = null;
    await persist(run);
  }
  await appendLog(
    `FALHA [${task.source === 'self' ? 'autônomo' : 'usuário'}] ${task.title}: ${message.slice(0, 300)}`,
  );
}

async function chooseDraft(
  context: ProviderContext,
  run: DeepWorksRun,
): Promise<{ draft: GeneratedDraft; note: string }> {
  if (isGeminiKeyConfigured()) {
    try {
      const draft = await generateDraftWithGemini(context);
      return { draft, note: '' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await appendLog(`Gemini falhou; usando motor local. ${message.slice(0, 300)}`);
      const draft = await generateDraftLocally(context);
      return { draft, note: `Fallback local acionado: ${message.slice(0, 300)}` };
    }
  }
  const draft = await generateDraftLocally(context);
  return { draft, note: 'GEMINI_API_KEY ausente; motor local usado.' };
}

async function existsInProject(relativePath: string): Promise<boolean> {
  try {
    await fsp.access(resolveInsideProject(relativePath));
    return true;
  } catch {
    return false;
  }
}

async function executeTask(task: DeepWorksTask, run: DeepWorksRun): Promise<void> {
  const config = await loadConfig();

  const context = await buildProviderContext(task, config);
  markPhase(run, 'architect', 'running', 'Analisando a árvore do projeto e os padrões existentes.');
  await persist(run);

  let draft: GeneratedDraft;
  let providerNote = '';
  try {
    const chosen = await chooseDraft(context, run);
    draft = chosen.draft;
    providerNote = chosen.note;
  } catch (error) {
    await failRun(
      run,
      task,
      'architect',
      `Nenhum motor conseguiu gerar a entrega: ${error instanceof Error ? error.message : String(error)}`,
      config,
    );
    return;
  }

  run.provider = draft.provider;
  run.model = draft.model;
  run.plan = [draft.plan, providerNote].filter(Boolean).join('\n\n').slice(0, 3_000);
  run.commitMessage = draft.commitMessage;
  run.tokenUsage = draft.tokenUsage;

  markPhase(
    run,
    'architect',
    'passed',
    run.plan || `Plano derivado da tarefa do tipo ${task.kind}.`,
  );
  markPhase(run, 'core', 'running', `Gerando código com ${draft.provider} (${draft.model}).`);
  await persist(run);

  let sanitized: { ok: boolean; files: SanitizedGeneratedFile[]; errors: string[] };
  try {
    sanitized = sanitizeGeneratedFiles(draft.files, {
      maxFiles: config.maxFilesPerRun,
      selfDirected: task.source === 'self',
    });
  } catch (error) {
    await failRun(
      run,
      task,
      'core',
      `Falha ao validar a resposta do motor: ${error instanceof Error ? error.message : String(error)}`,
      config,
    );
    return;
  }

  if (!sanitized.ok) {
    await failRun(
      run,
      task,
      'core',
      `Código rejeitado pela política de segurança: ${sanitized.errors.slice(0, 4).join(' ')}`,
      config,
    );
    return;
  }

  if (task.source === 'self') {
    if (!isSelfDirectedKind(task.kind)) {
      await failRun(run, task, 'core', 'Tipo de tarefa inválido para execução autônoma.', config);
      return;
    }
    for (const file of sanitized.files) {
      if (file.action !== 'create') {
        await failRun(
          run,
          task,
          'core',
          `Execução autônoma só pode criar arquivos novos; ${file.path} foi marcado como update.`,
          config,
        );
        return;
      }
      if (await existsInProject(file.path)) {
        await failRun(
          run,
          task,
          'core',
          `Execução autônoma não pode sobrescrever ${file.path}, que já existe.`,
          config,
        );
        return;
      }
    }
  }

  run.files = sanitized.files.map((file) => ({
    path: file.path,
    action: file.action,
    summary: file.summary,
    bytes: file.bytes,
    preview: preview(file.content),
  }));

  markPhase(
    run,
    'core',
    'passed',
    `${sanitized.files.length} arquivo(s) gerados: ${sanitized.files
      .map((file) => file.path)
      .join(', ')
      .slice(0, 500)}`,
  );
  markPhase(run, 'shield', 'running', 'Copiando para sandbox isolado e executando typecheck.');
  await persist(run);

  const validation: DeepWorksValidationResult = {
    typecheck: false,
    tests: false,
    durationMs: 0,
    typecheckOutput: '',
    testsOutput: '',
  };
  const validationStart = Date.now();

  let sandboxRoot: string;
  try {
    sandboxRoot = await prepareSandbox(run.id);
    run.sandboxPath = sandboxRoot;
    await writeFilesToSandbox(sandboxRoot, sanitized.files);
  } catch (error) {
    await failRun(
      run,
      task,
      'shield',
      `Falha ao preparar o sandbox: ${error instanceof Error ? error.message : String(error)}`,
      config,
    );
    return;
  }

  const typecheck = await runTypecheck(sandboxRoot);
  validation.typecheck = typecheck.ok;
  validation.typecheckOutput = typecheck.output.slice(0, 6_000);
  run.validation = { ...validation };
  await persist(run);

  if (!typecheck.ok) {
    validation.durationMs = Date.now() - validationStart;
    await failRun(
      run,
      task,
      'shield',
      `Typecheck falhou: ${typecheck.output.slice(-1_200)}`,
      config,
    );
    return;
  }

  markPhase(run, 'shield', 'passed', 'Typecheck concluído sem erros.');
  markPhase(run, 'forge', 'running', 'Executando a suíte de testes do projeto.');
  await persist(run);

  const tests = await runTests(sandboxRoot);
  validation.tests = tests.ok;
  validation.testsOutput = tests.output.slice(0, 6_000);
  validation.durationMs = Date.now() - validationStart;
  run.validation = { ...validation };
  await persist(run);

  if (!tests.ok) {
    await failRun(
      run,
      task,
      'forge',
      `Testes falharam: ${tests.output.slice(-1_200)}`,
      config,
    );
    return;
  }

  markPhase(
    run,
    'forge',
    'passed',
    `${tests.files.length} arquivo(s) de teste executados com sucesso.`,
  );

  if (!config.autoCommit) {
    run.status = 'passed';
    run.finishedAt = new Date().toISOString();
    await persist(run);
    await updateTask(task.id, {
      status: 'passed',
      runId: run.id,
      error: null,
      attempts: task.attempts + 1,
    });
    await appendLog(
      `OK (sem commit) ${task.title}: validação concluída; auto-commit está desligado.`,
    );
    return;
  }

  const applied = await applyGeneratedFiles(
    sanitized.files,
    `DeepWorks(${task.source === 'self' ? 'autonomo' : 'usuario'}): ${draft.commitMessage}`,
  );

  if (!applied.ok) {
    await failRun(run, task, 'forge', `Commit não aplicado: ${applied.error}`, config);
    return;
  }

  run.commitHash = applied.commitHash;
  run.status = 'committed';
  run.finishedAt = new Date().toISOString();
  markPhase(
    run,
    'forge',
    'passed',
    `Commit ${applied.commitHash ?? ''} criado com ${applied.applied.length} arquivo(s).`,
  );
  await persist(run);
  await updateTask(task.id, {
    status: 'passed',
    runId: run.id,
    error: null,
    attempts: task.attempts + 1,
  });
  await cleanupSandbox(run.id);
  run.sandboxPath = null;
  await persist(run);
  await appendLog(
    `COMMIT ${applied.commitHash ?? ''} [${task.source === 'self' ? 'autônomo' : 'usuário'}] ${task.title} (${applied.applied.join(', ')})`,
  );
}

export interface ProcessResult {
  processed: boolean;
  taskId?: string;
  runId?: string;
  runStatus?: DeepWorksRun['status'];
  message?: string;
}

/** Executa uma tarefa específica por ID (usado pela API de agentes). */
export async function runTaskById(taskId: string): Promise<ProcessResult> {
  const acquired = await acquireRunLock();
  if (!acquired) {
    return { processed: false, message: 'Outra execução do DeepWorks está em andamento.' };
  }

  try {
    const tasks = await listTasks();
    const task = tasks.find((item) => item.id === taskId);
    if (!task) return { processed: false, message: `Tarefa ${taskId} não encontrada.` };
    if (task.status !== 'queued') {
      return { processed: false, message: `Tarefa ${taskId} já está ${task.status}.` };
    }

    await updateTask(task.id, { status: 'running', error: null });
    const runningTask = { ...task, status: 'running' as const };
    const run = newRun(runningTask);
    await updateTask(task.id, { runId: run.id });
    await persist(run);
    await appendLog(
      `INÍCIO [agentes] ${task.title} (${run.id})`,
    );
    await executeTask(runningTask, run);
    return {
      processed: true,
      taskId: task.id,
      runId: run.id,
      runStatus: run.status,
      message: run.error ?? `Execução finalizada com status ${run.status}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendLog(`ERRO ao executar ${taskId}: ${message.slice(0, 400)}`);
    await updateTask(taskId, { status: 'failed', error: message.slice(0, 2_000) }).catch(
      () => undefined,
    );
    return { processed: false, message };
  } finally {
    await releaseRunLock();
  }
}

export async function processNextTask(): Promise<ProcessResult> {
  const acquired = await acquireRunLock();
  if (!acquired) {
    return { processed: false, message: 'Outra execução do DeepWorks está em andamento.' };
  }

  let task: DeepWorksTask | null = null;
  try {
    task = await getNextQueuedTask();
    if (!task) return { processed: false, message: 'Nenhuma tarefa na fila.' };

    await updateTask(task.id, { status: 'running', error: null });
    task = { ...task, status: 'running' };
    const run = newRun(task);
    await updateTask(task.id, { runId: run.id });
    await persist(run);
    await appendLog(
      `INÍCIO [${task.source === 'self' ? 'autônomo' : 'usuário'}] ${task.title} (${run.id})`,
    );

    await executeTask(task, run);
    return {
      processed: true,
      taskId: task.id,
      runId: run.id,
      runStatus: run.status,
      message: run.error ?? `Execução finalizada com status ${run.status}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await appendLog(`ERRO NÃO TRATADO: ${message.slice(0, 500)}`);
    if (task) {
      await updateTask(task.id, { status: 'failed', error: message.slice(0, 2_000) }).catch(
        () => undefined,
      );
    }
    return { processed: false, message };
  } finally {
    await releaseRunLock();
  }
}

/* --------------------------- self-directed --------------------------- */

const SELF_PLAN_COOLDOWN_MS = 15 * 60_000;
const SELF_RUN_COOLDOWN_MS = 10 * 60_000;

export async function maybePlanSelfTask(): Promise<DeepWorksTask | null> {
  const config = await loadConfig();
  if (!config.selfDirected || config.maxSelfTasksPerDay <= 0) return null;
  if (!isGeminiKeyConfigured()) return null;

  const tasks = await listTasks();
  if (tasks.some((task) => task.status === 'queued' || task.status === 'running')) return null;

  const selfTasksToday = await countSelfTasksToday();
  if (selfTasksToday >= config.maxSelfTasksPerDay) return null;

  const lastPlan = await readLastSelfPlan();
  if (lastPlan && Date.now() - new Date(lastPlan.at).getTime() < SELF_PLAN_COOLDOWN_MS) {
    return null;
  }

  const recentRuns = await listRuns(1);
  const latest = recentRuns[0];
  if (latest?.status === 'running') return null;
  if (latest?.finishedAt && Date.now() - new Date(latest.finishedAt).getTime() < SELF_RUN_COOLDOWN_MS) {
    return null;
  }

  const [tree, readme, packageJson, recentCommits] = await Promise.all([
    buildProjectTree(),
    readTextIfExists(path.join(PROJECT_ROOT, 'README.md')),
    readTextIfExists(path.join(PROJECT_ROOT, 'package.json')),
    getRecentCommits(8),
  ]);

  const plan = await planNextTaskWithGemini({
    config,
    tree,
    readme: readme ?? '',
    packageJson: packageJson ?? '',
    recentCommits,
    existingTitles: tasks
      .filter((task) => task.source === 'self')
      .slice(-20)
      .map((task) => task.title),
  });

  if (!plan) return null;

  const prompt = `${plan.prompt}\n\n[Critério autônomo do Architect] ${plan.rationale}`.trim();
  const task = await createTask({
    title: plan.title,
    prompt,
    kind: plan.kind,
    source: 'self',
    priority: 0,
  });
  await markSelfPlan(plan.title);
  await appendLog(`ARCHITECT propôs tarefa autônoma: ${plan.title}`);
  return task;
}

export async function getFilledPhaseSummary(
  run: DeepWorksRun,
  engine: DeepWorksPhase['engine'],
): Promise<string> {
  return phaseError(run, engine);
}
