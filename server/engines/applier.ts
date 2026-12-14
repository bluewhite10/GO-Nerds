import fsp from 'node:fs/promises';
import path from 'node:path';
import type { SanitizedGeneratedFile } from '../../src/utils/deepworksSafety';
import { resolveInsideProject } from './paths';
import { commitFiles, getPathStatus, isGitRepo, isPathIgnored, runGit } from './git';

export interface ApplyResult {
  ok: boolean;
  commitHash: string | null;
  error: string | null;
  applied: string[];
}

function normalizeCommitMessage(message: string): string {
  return message.replace(/\s+/g, ' ').trim().slice(0, 180) || 'DeepWorks: código gerado';
}

export async function applyGeneratedFiles(
  files: SanitizedGeneratedFile[],
  commitMessage: string,
): Promise<ApplyResult> {
  if (files.length === 0) {
    return { ok: false, commitHash: null, error: 'Nenhum arquivo para aplicar.', applied: [] };
  }
  if (!(await isGitRepo())) {
    return {
      ok: false,
      commitHash: null,
      error: 'O projeto não é um repositório git; auto-commit indisponível.',
      applied: [],
    };
  }

  const targets: Array<{ file: SanitizedGeneratedFile; fullPath: string; snapshot: string | null }> = [];

  for (const file of files) {
    const fullPath = resolveInsideProject(file.path);
    if (await isPathIgnored(file.path)) {
      return {
        ok: false,
        commitHash: null,
        error: `${file.path} está no .gitignore e não pode ser commitado.`,
        applied: [],
      };
    }
    const status = await getPathStatus(file.path);
    if (status) {
      return {
        ok: false,
        commitHash: null,
        error: `${file.path} tem alterações não commitadas. Faça commit ou reverta antes de aplicar o DeepWorks.`,
        applied: [],
      };
    }
    let snapshot: string | null = null;
    try {
      snapshot = await fsp.readFile(fullPath, 'utf8');
    } catch {
      snapshot = null;
    }
    targets.push({ file, fullPath, snapshot });
  }

  const paths = targets.map((target) => target.file.path);
  const written: typeof targets = [];

  const restore = async () => {
    for (const target of written.reverse()) {
      try {
        if (target.snapshot === null) {
          await fsp.rm(target.fullPath, { force: true });
        } else {
          await fsp.mkdir(path.dirname(target.fullPath), { recursive: true });
          await fsp.writeFile(target.fullPath, target.snapshot, 'utf8');
        }
      } catch {
        // best effort rollback
      }
    }
    await runGit(['reset', '--', ...paths]);
  };

  try {
    for (const target of targets) {
      await fsp.mkdir(path.dirname(target.fullPath), { recursive: true });
      await fsp.writeFile(target.fullPath, target.file.content, 'utf8');
      written.push(target);
    }
  } catch (error) {
    await restore();
    return {
      ok: false,
      commitHash: null,
      error: `Falha ao escrever arquivos: ${error instanceof Error ? error.message : String(error)}`,
      applied: [],
    };
  }

  const commit = await commitFiles(paths, normalizeCommitMessage(commitMessage));
  if (!commit.ok) {
    await restore();
    return {
      ok: false,
      commitHash: null,
      error: commit.error ?? 'Falha ao criar o commit.',
      applied: [],
    };
  }

  return { ok: true, commitHash: commit.hash, error: null, applied: paths };
}
