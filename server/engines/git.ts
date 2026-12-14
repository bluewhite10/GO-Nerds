import { spawn } from 'node:child_process';
import { PROJECT_ROOT } from './paths';

export interface CommandResult {
  code: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  spawnError: string | null;
}

export interface RunCommandOptions {
  cwd?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  maxOutput?: number;
}

function terminateTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
    return;
  }
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
}

export function runCommand(
  command: string,
  args: string[],
  options: RunCommandOptions = {},
): Promise<CommandResult> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const maxOutput = options.maxOutput ?? 240_000;

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let spawnError: string | null = null;
    let settled = false;

    const child = spawn(command, args, {
      cwd: options.cwd ?? PROJECT_ROOT,
      env: { ...process.env, ...options.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      windowsHide: true,
      shell: false,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      terminateTree(child.pid);
    }, timeoutMs);

    const push = (current: string, chunk: Buffer): string => {
      const next = current + chunk.toString('utf8');
      return next.length > maxOutput ? next.slice(next.length - maxOutput) : next;
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout = push(stdout, chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = push(stderr, chunk);
    });
    child.on('error', (error) => {
      spawnError = error.message;
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code: typeof code === 'number' ? code : -1,
        stdout,
        stderr,
        timedOut,
        spawnError,
      });
    });
  });
}

export async function runGit(
  args: string[],
  options: RunCommandOptions = {},
): Promise<CommandResult> {
  return runCommand('git', args, { cwd: PROJECT_ROOT, timeoutMs: 30_000, ...options });
}

export async function isGitRepo(): Promise<boolean> {
  const result = await runGit(['rev-parse', '--is-inside-work-tree']);
  return result.code === 0 && result.stdout.trim() === 'true';
}

export async function isGitDirty(): Promise<boolean> {
  const result = await runGit(['status', '--porcelain']);
  return result.code === 0 && result.stdout.trim().length > 0;
}

export async function getPathStatus(relativePath: string): Promise<string> {
  const result = await runGit(['status', '--porcelain', '--', relativePath]);
  return result.code === 0 ? result.stdout.trim() : '';
}

export async function isPathIgnored(relativePath: string): Promise<boolean> {
  const result = await runGit(['check-ignore', '-q', '--', relativePath]);
  return result.code === 0;
}

export async function getHeadFileContent(relativePath: string): Promise<string | null> {
  const result = await runGit(['show', `HEAD:${relativePath}`]);
  if (result.code !== 0) return null;
  return result.stdout;
}

export interface CommitResult {
  ok: boolean;
  hash: string | null;
  error: string | null;
}

export async function commitFiles(paths: string[], message: string): Promise<CommitResult> {
  if (paths.length === 0) return { ok: false, hash: null, error: 'Nenhum arquivo para commitar.' };
  const add = await runGit(['add', '--', ...paths]);
  if (add.code !== 0) {
    return {
      ok: false,
      hash: null,
      error: `git add falhou: ${(add.stderr || add.stdout).trim().slice(0, 500)}`,
    };
  }
  const commit = await runGit(['commit', '-m', message, '--', ...paths]);
  if (commit.code !== 0) {
    const output = `${commit.stdout}\n${commit.stderr}`.trim();
    return {
      ok: false,
      hash: null,
      error: /nothing to commit|nada a submeter/i.test(output)
        ? 'Nenhuma alteração real para commitar (conteúdo idêntico ao existente).'
        : `git commit falhou: ${output.slice(0, 700)}`,
    };
  }
  const hash = await runGit(['rev-parse', '--short', 'HEAD']);
  const status = await runGit(['status', '--porcelain', '--', ...paths]);
  if (status.code === 0 && status.stdout.trim()) {
    return {
      ok: false,
      hash: hash.code === 0 ? hash.stdout.trim() : null,
      error: 'O commit foi criado, mas os arquivos ainda aparecem como modificados.',
    };
  }
  return { ok: true, hash: hash.code === 0 ? hash.stdout.trim() : null, error: null };
}

export async function getRecentCommits(limit = 8): Promise<string[]> {
  const result = await runGit(['log', `-${Math.max(1, Math.min(30, limit))}`, '--pretty=%h %s']);
  if (result.code !== 0) return [];
  return result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
