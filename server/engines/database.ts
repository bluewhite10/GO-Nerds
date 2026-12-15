import fsp from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PROJECT_ROOT, sleep, writeFileAtomic } from './paths';

const DATA_DIR = path.join(PROJECT_ROOT, '.deepworks', 'db');
const LOCKS_DIR = path.join(DATA_DIR, 'locks');

let ready: Promise<void> | null = null;

export function ensureDb(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.mkdir(LOCKS_DIR, { recursive: true });
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready as Promise<void>;
}

/** Gera um ID globalmente único e legível por humano. */
export function uniqueId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomUUID().slice(0, 10)}`;
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fsp.readFile(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** Lock cross-process por arquivo, com expiração para não travar o sistema. */
export async function withLock<T>(
  name: string,
  fn: () => Promise<T>,
  staleMs = 30_000,
): Promise<T> {
  await ensureDb();
  const lockFile = path.join(LOCKS_DIR, `${name}.lock`);
  const deadline = Date.now() + 8_000;

  for (;;) {
    try {
      const handle = await fsp.open(lockFile, 'wx');
      await handle.writeFile(JSON.stringify({ pid: process.pid, at: Date.now() }));
      await handle.close();
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      try {
        const stat = await fsp.stat(lockFile);
        if (Date.now() - stat.mtimeMs > staleMs) await fsp.rm(lockFile, { force: true });
      } catch {
        // lock vanished; retry
      }
      if (Date.now() > deadline) throw new Error(`Banco ocupado (${name}). Tente novamente.`);
      await sleep(25);
    }
  }

  try {
    return await fn();
  } finally {
    await fsp.rm(lockFile, { force: true }).catch(() => undefined);
  }
}

type Identifiable = Record<string, unknown>;

/** Coleção persistida em JSON, com chave primária configurável. */
export class Collection<T> {
  private readonly file: string;
  private readonly lockName: string;

  constructor(
    private readonly name: string,
    private readonly key = 'id',
    private readonly fallback: T[] = [],
  ) {
    this.file = path.join(DATA_DIR, `${name}.json`);
    this.lockName = `collection-${name}`;
  }

  private keyOf(item: T): string {
    return String((item as Record<string, unknown>)[this.key]);
  }

  async all(): Promise<T[]> {
    await ensureDb();
    return readJson<T[]>(this.file, this.fallback);
  }

  async find(id: string): Promise<T | null> {
    const items = await this.all();
    return items.find((item) => this.keyOf(item) === id) ?? null;
  }

  async insert(item: T): Promise<T> {
    return withLock(this.lockName, async () => {
      const items = await this.all();
      items.push(item);
      await writeJson(this.file, items);
      return item;
    });
  }

  async update(id: string, patch: Partial<T>): Promise<T | null> {
    return withLock(this.lockName, async () => {
      const items = await this.all();
      const index = items.findIndex((item) => this.keyOf(item) === id);
      if (index < 0) return null;
      items[index] = { ...items[index], ...patch, [this.key]: id };
      await writeJson(this.file, items);
      return { ...items[index] };
    });
  }

  async upsert(item: T): Promise<T> {
    return withLock(this.lockName, async () => {
      const items = await this.all();
      const index = items.findIndex((entry) => this.keyOf(entry) === this.keyOf(item));
      if (index >= 0) items[index] = item;
      else items.push(item);
      await writeJson(this.file, items);
      return item;
    });
  }

  async remove(id: string): Promise<boolean> {
    return withLock(this.lockName, async () => {
      const items = await this.all();
      const next = items.filter((item) => this.keyOf(item) !== id);
      if (next.length === items.length) return false;
      await writeJson(this.file, next);
      return true;
    });
  }

  async count(): Promise<number> {
    return (await this.all()).length;
  }
}
