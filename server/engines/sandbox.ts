import fsp from 'node:fs/promises';
import path from 'node:path';
import type { SanitizedGeneratedFile } from '../../src/utils/deepworksSafety';
import { NODE_EXE, PROJECT_ROOT, SANDBOX_DIR, TSC_BIN, TSX_CLI, toPosixPath } from './paths';
import { runCommand } from './git';

const EXCLUDED_TOP_LEVEL = new Set([
  'node_modules',
  '.git',
  'dist',
  'dev-dist',
  '.deepworks',
  '.dragao-azul-data',
  '.aistudio',
  'coverage',
]);

function shouldCopy(source: string): boolean {
  const relative = path.relative(PROJECT_ROOT, source);
  if (!relative) return true;
  const segments = relative.split(path.sep);
  if (EXCLUDED_TOP_LEVEL.has(segments[0])) return false;
  const base = path.basename(source);
  if (base.startsWith('.env')) return false;
  if (base.endsWith('.log') || base.endsWith('.tsbuildinfo')) return false;
  return true;
}

export async function prepareSandbox(runId: string): Promise<string> {
  const sandboxRoot = path.join(SANDBOX_DIR, runId);
  await fsp.rm(sandboxRoot, { recursive: true, force: true });
  await fsp.mkdir(sandboxRoot, { recursive: true });
  await fsp.cp(PROJECT_ROOT, sandboxRoot, {
    recursive: true,
    force: true,
    filter: shouldCopy,
  });

  const sandboxModules = path.join(sandboxRoot, 'node_modules');
  await fsp.rm(sandboxModules, { recursive: true, force: true }).catch(() => undefined);
  await fsp.symlink(path.join(PROJECT_ROOT, 'node_modules'), sandboxModules, 'junction');
  return sandboxRoot;
}

function resolveInSandbox(sandboxRoot: string, relativePath: string): string {
  const full = path.resolve(sandboxRoot, relativePath);
  const relative = path.relative(sandboxRoot, full);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Caminho inválido no sandbox: ${relativePath}`);
  }
  return full;
}

export async function writeFilesToSandbox(
  sandboxRoot: string,
  files: SanitizedGeneratedFile[],
): Promise<void> {
  for (const file of files) {
    const full = resolveInSandbox(sandboxRoot, file.path);
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, file.content, 'utf8');
  }
}

async function walkTestFiles(
  directory: string,
  baseRoot: string,
  output: string[],
): Promise<void> {
  let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }> = [];
  try {
    entries = await fsp.readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walkTestFiles(full, baseRoot, output);
    } else if (entry.isFile() && /\.test\.tsx?$/.test(entry.name)) {
      output.push(toPosixPath(path.relative(baseRoot, full)));
    }
    if (output.length >= 60) return;
  }
}

export async function runTypecheck(
  sandboxRoot: string,
): Promise<{ ok: boolean; output: string; durationMs: number }> {
  const startedAt = Date.now();
  try {
    await fsp.access(TSC_BIN);
  } catch {
    return {
      ok: false,
      output: `TypeScript não encontrado em node_modules (${TSC_BIN}).`,
      durationMs: Date.now() - startedAt,
    };
  }
  const result = await runCommand(NODE_EXE, [TSC_BIN, '--noEmit', '-p', 'tsconfig.json'], {
    cwd: sandboxRoot,
    timeoutMs: 180_000,
  });
  const output = [result.stdout, result.stderr]
    .join('\n')
    .trim()
    .slice(-12_000);
  const ok = result.code === 0 && !result.timedOut && !result.spawnError;
  return {
    ok,
    output:
      output ||
      (ok
        ? 'Typecheck concluído sem erros.'
        : result.timedOut
          ? 'Typecheck excedeu o tempo limite.'
          : `Typecheck falhou (código ${result.code}).`),
    durationMs: Date.now() - startedAt,
  };
}

export async function runTests(
  sandboxRoot: string,
): Promise<{ ok: boolean; output: string; durationMs: number; files: string[] }> {
  const startedAt = Date.now();
  const testFiles: string[] = [];
  // Test paths are relative to the sandbox root, which mirrors the project layout.
  await walkTestFiles(path.join(sandboxRoot, 'src'), sandboxRoot, testFiles);

  if (testFiles.length === 0) {
    return {
      ok: true,
      output: 'Nenhum arquivo *.test.ts encontrado.',
      durationMs: Date.now() - startedAt,
      files: [],
    };
  }

  const result = await runCommand(NODE_EXE, [TSX_CLI, '--test', ...testFiles], {
    cwd: sandboxRoot,
    timeoutMs: 240_000,
  });
  const output = [result.stdout, result.stderr]
    .join('\n')
    .trim()
    .slice(-14_000);
  const ok = result.code === 0 && !result.timedOut && !result.spawnError;
  return {
    ok,
    output:
      output ||
      (ok
        ? 'Testes concluídos com sucesso.'
        : result.timedOut
          ? 'Testes excederam o tempo limite.'
          : `Testes falharam (código ${result.code}).`),
    durationMs: Date.now() - startedAt,
    files: testFiles,
  };
}

export async function cleanupSandbox(runId: string): Promise<void> {
  await fsp.rm(path.join(SANDBOX_DIR, runId), { recursive: true, force: true }).catch(() => undefined);
}

export async function removeSandbox(sandboxRoot: string): Promise<void> {
  const resolved = path.resolve(sandboxRoot);
  if (!resolved.startsWith(path.resolve(SANDBOX_DIR))) return;
  await fsp.rm(resolved, { recursive: true, force: true }).catch(() => undefined);
}
