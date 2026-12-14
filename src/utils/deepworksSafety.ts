import type { DeepWorksTaskKind } from '../types/deepworks';

/** Directories the engines may create or edit. Everything else is blocked. */
export const DEEPWORKS_ALLOWED_PREFIXES = ['src/', 'docs/', 'public/'] as const;

/** Critical files that autonomous engines must never touch. */
export const DEEPWORKS_BLOCKED_PATHS = [
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'tsconfig.json',
  'vite.config.ts',
  'server.ts',
  'index.html',
  'firebase.json',
  'README.md',
  'src/app.tsx',
  'src/main.tsx',
  'src/index.css',
  'src/firebase.ts',
] as const;

/** Prefixes that are always off-limits (case-insensitive). */
export const DEEPWORKS_BLOCKED_PREFIXES = [
  '.git/',
  '.github/',
  '.deepworks/',
  '.dragao-azul-data/',
  '.aistudio/',
  'node_modules/',
  'dist/',
  'dev-dist/',
  'coverage/',
  'server/',
  'scripts/',
  'src/assets/',
  'src/contexts/',
] as const;

/** Only these file types can be generated. */
export const DEEPWORKS_ALLOWED_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.css',
  '.md',
  '.json',
  '.txt',
  '.svg',
] as const;

/** Self-directed runs may only create brand-new files in these folders. */
export const DEEPWORKS_SELF_ALLOWED_PREFIXES = [
  'src/components/generated/',
  'src/utils/generated/',
  'src/data/generated/',
  'docs/generated/',
] as const;

export interface RawGeneratedFile {
  path?: unknown;
  content?: unknown;
  action?: unknown;
  summary?: unknown;
}

export interface SanitizedGeneratedFile {
  path: string;
  content: string;
  action: 'create' | 'update';
  summary: string;
  bytes: number;
}

export interface SanitizeOptions {
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
  selfDirected?: boolean;
}

export interface SanitizeResult {
  ok: boolean;
  files: SanitizedGeneratedFile[];
  errors: string[];
}

const DEFAULT_MAX_FILES = 12;
const DEFAULT_MAX_FILE_BYTES = 120_000;
const DEFAULT_MAX_TOTAL_BYTES = 600_000;
const MAX_PATH_LENGTH = 160;

const SECRET_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'chave Google AI', pattern: /\bAIza[0-9A-Za-z_-]{20,}/ },
  { label: 'chave Google AI (formato novo)', pattern: /\bAQ\.[0-9A-Za-z_-]{20,}/ },
  { label: 'chave OpenAI', pattern: /\bsk-[A-Za-z0-9_-]{20,}/ },
  { label: 'token GitHub', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/ },
  { label: 'token Slack', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  {
    label: 'chave privada',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
];

const DANGEROUS_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'import de child_process', pattern: /(?:from\s+|require\()\s*['"](?:node:)?child_process['"]/ },
  { label: 'execSync/spawnSync', pattern: /\b(?:execSync|spawnSync|execFileSync)\s*\(/ },
  { label: 'eval', pattern: /\beval\s*\(/ },
  { label: 'new Function', pattern: /\bnew\s+Function\s*\(/ },
  { label: 'desativação de typecheck', pattern: /@ts-(?:nocheck|ignore)/ },
  { label: 'marcador de conflito', pattern: /^(?:<{7}|={7}|>{7})/m },
];

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function lower(value: string): string {
  return value.toLowerCase();
}

/**
 * Normalizes an engine-provided relative path and rejects traversal,
 * absolute paths, dotfiles and malformed segments.
 */
export function normalizeGeneratedPath(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let value = raw.trim().replace(/\\/g, '/');
  if (!value || value.length > MAX_PATH_LENGTH) return null;
  if (value.startsWith('/') || /^[a-zA-Z]:/.test(value)) return null;
  if (/[\u0000-\u001f]/.test(value)) return null;
  while (value.startsWith('./')) {
    value = value.slice(2);
  }
  value = value.replace(/\/{2,}/g, '/');
  if (value.endsWith('/')) return null;

  const segments = value.split('/');
  if (segments.length > 16) return null;
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') return null;
    if (segment.startsWith('.')) return null;
    if (segment.includes(':')) return null;
    if (segment.length > 100) return null;
  }
  return value;
}

export function isGeneratedPathAllowed(normalizedPath: string, selfDirected = false): boolean {
  const value = lower(normalizedPath);
  if (DEEPWORKS_BLOCKED_PATHS.some((blocked) => lower(blocked) === value)) return false;
  if (DEEPWORKS_BLOCKED_PREFIXES.some((prefix) => value.startsWith(lower(prefix)))) return false;

  const allowedPrefixes = selfDirected
    ? DEEPWORKS_SELF_ALLOWED_PREFIXES
    : DEEPWORKS_ALLOWED_PREFIXES;
  if (!allowedPrefixes.some((prefix) => value.startsWith(lower(prefix)))) return false;

  const extension = value.slice(value.lastIndexOf('.'));
  if (!DEEPWORKS_ALLOWED_EXTENSIONS.includes(extension as (typeof DEEPWORKS_ALLOWED_EXTENSIONS)[number])) {
    return false;
  }
  return true;
}

export function scanGeneratedContent(content: string): string | null {
  for (const item of SECRET_PATTERNS) {
    if (item.pattern.test(content)) return `Conteúdo bloqueado: possível ${item.label}.`;
  }
  for (const item of DANGEROUS_PATTERNS) {
    if (item.pattern.test(content)) return `Conteúdo bloqueado: ${item.label}.`;
  }
  return null;
}

export function sanitizeGeneratedFiles(raw: unknown, options: SanitizeOptions = {}): SanitizeResult {
  const maxFiles = Math.max(1, options.maxFiles ?? DEFAULT_MAX_FILES);
  const maxFileBytes = Math.max(1, options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES);
  const maxTotalBytes = Math.max(1, options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES);
  const errors: string[] = [];
  const files: SanitizedGeneratedFile[] = [];

  if (!Array.isArray(raw)) {
    return { ok: false, files: [], errors: ['A resposta do motor não contém uma lista de arquivos.'] };
  }
  if (raw.length === 0) {
    return { ok: false, files: [], errors: ['O motor não gerou nenhum arquivo.'] };
  }
  if (raw.length > maxFiles) {
    errors.push(`O motor tentou gerar ${raw.length} arquivos; o limite é ${maxFiles}.`);
  }

  const seen = new Set<string>();
  let totalBytes = 0;

  raw.slice(0, maxFiles).forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      errors.push(`Arquivo #${index + 1}: formato inválido.`);
      return;
    }
    const candidate = item as RawGeneratedFile;
    const normalized = typeof candidate.path === 'string' ? normalizeGeneratedPath(candidate.path) : null;
    if (!normalized) {
      errors.push(`Arquivo #${index + 1}: caminho inválido ou fora do projeto.`);
      return;
    }
    if (!isGeneratedPathAllowed(normalized, options.selfDirected)) {
      errors.push(`${normalized}: caminho não permitido para este motor.`);
      return;
    }
    if (seen.has(normalized)) {
      errors.push(`${normalized}: caminho duplicado na mesma execução.`);
      return;
    }
    if (typeof candidate.content !== 'string' || candidate.content.trim().length === 0) {
      errors.push(`${normalized}: conteúdo vazio.`);
      return;
    }
    const content = candidate.content.replace(/\r\n/g, '\n');
    const bytes = byteLength(content);
    if (bytes > maxFileBytes) {
      errors.push(`${normalized}: ${bytes} bytes excede o limite de ${maxFileBytes}.`);
      return;
    }
    totalBytes += bytes;
    if (totalBytes > maxTotalBytes) {
      errors.push(`A execução excedeu o limite total de ${maxTotalBytes} bytes.`);
      return;
    }
    const contentError = scanGeneratedContent(content);
    if (contentError) {
      errors.push(`${normalized}: ${contentError}`);
      return;
    }
    seen.add(normalized);
    const summary =
      typeof candidate.summary === 'string' && candidate.summary.trim()
        ? candidate.summary.trim().slice(0, 200)
        : 'Arquivo gerado pelo DeepWorks.';
    files.push({
      path: normalized,
      content,
      action: candidate.action === 'update' ? 'update' : 'create',
      summary,
      bytes,
    });
  });

  if (errors.length > 0) {
    return { ok: false, files, errors };
  }
  if (files.length === 0) {
    return { ok: false, files: [], errors: ['Nenhum arquivo válido foi gerado.'] };
  }
  return { ok: true, files, errors: [] };
}

export function isSelfDirectedKind(kind: DeepWorksTaskKind): boolean {
  return kind === 'component' || kind === 'module' || kind === 'test' || kind === 'docs';
}
