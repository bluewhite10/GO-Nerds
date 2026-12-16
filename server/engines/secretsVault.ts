import path from 'node:path';
import fsp from 'node:fs/promises';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { PROJECT_ROOT } from './paths';

/**
 * Cofre de segredos do DRAGON CODER.
 * Guarda chaves de API e IDs em arquivo local criptografado (AES-256-GCM),
 * fora do git (.deepworks/). Nunca expõe o valor completo na listagem.
 */

const VAULT_DIR = path.join(PROJECT_ROOT, '.deepworks', 'vault');
const VAULT_FILE = path.join(VAULT_DIR, 'secrets.json.enc');
const META_FILE = path.join(VAULT_DIR, 'meta.json');
const ALGORITHM = 'aes-256-gcm';

export interface SecretRecord {
  id: string;
  name: string;
  kind: 'api_key' | 'project_id' | 'token' | 'id' | 'other';
  provider: string;
  masked: string;
  envVarName: string;
  hint: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

interface VaultEntry {
  id: string;
  name: string;
  kind: SecretRecord['kind'];
  provider: string;
  value: string;
  envVarName: string;
  hint: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

function deriveKey(): Buffer {
  const machine = process.env.DEEPWORKS_VAULT_KEY || process.env.USERNAME || 'dragao-coder-local';
  return createHash('sha256').update(`deepworks-vault::${machine}`).digest();
}

function mask(value: string): string {
  if (value.length <= 8) return '••••••';
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

async function ensureVault(): Promise<void> {
  await fsp.mkdir(VAULT_DIR, { recursive: true });
}

async function readEntries(): Promise<VaultEntry[]> {
  await ensureVault();
  try {
    const encrypted = await fsp.readFile(VAULT_FILE);
    if (encrypted.length < 28) return [];
    const iv = encrypted.subarray(0, 12);
    const tag = encrypted.subarray(12, 28);
    const payload = encrypted.subarray(28);
    const decipher = createDecipheriv(ALGORITHM, deriveKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(payload), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as VaultEntry[];
  } catch {
    return [];
  }
}

async function writeEntries(entries: VaultEntry[]): Promise<void> {
  await ensureVault();
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, deriveKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(entries), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const output = Buffer.concat([iv, tag, encrypted]);
  const temp = `${VAULT_FILE}.tmp-${process.pid}`;
  await fsp.writeFile(temp, output);
  await fsp.rename(temp, VAULT_FILE);
  await fsp.writeFile(
    META_FILE,
    `${JSON.stringify({ algorithm: ALGORITHM, updatedAt: new Date().toISOString(), count: entries.length }, null, 2)}\n`,
    'utf8',
  );
}

function newId(): string {
  return `sec_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
}

function toRecord(entry: VaultEntry): SecretRecord {
  return {
    id: entry.id,
    name: entry.name,
    kind: entry.kind,
    provider: entry.provider,
    masked: mask(entry.value),
    envVarName: entry.envVarName,
    hint: entry.hint,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    lastUsedAt: entry.lastUsedAt,
  };
}

export async function listSecrets(): Promise<SecretRecord[]> {
  const entries = await readEntries();
  return entries.map(toRecord);
}

export async function getSecret(id: string): Promise<VaultEntry | null> {
  const entries = await readEntries();
  return entries.find((item) => item.id === id) ?? null;
}

export async function saveSecret(input: {
  name: string;
  kind: SecretRecord['kind'];
  provider: string;
  value: string;
  envVarName?: string;
  hint?: string;
}): Promise<SecretRecord> {
  const value = String(input.value ?? '').trim();
  if (value.length < 4) throw new Error('O segredo deve ter pelo menos 4 caracteres.');
  const name = String(input.name ?? '').trim().slice(0, 80);
  if (name.length < 2) throw new Error('Informe um nome para o segredo.');
  const kind: SecretRecord['kind'] = ['api_key', 'project_id', 'token', 'id', 'other'].includes(input.kind)
    ? input.kind
    : 'other';

  const entries = await readEntries();
  const now = new Date().toISOString();
  const existing = entries.find(
    (item) => item.name.toLowerCase() === name.toLowerCase() && item.provider === input.provider,
  );
  if (existing) {
    existing.value = value;
    existing.kind = kind;
    existing.envVarName = String(input.envVarName ?? existing.envVarName ?? '').slice(0, 64);
    existing.hint = String(input.hint ?? '').slice(0, 200);
    existing.updatedAt = now;
    await writeEntries(entries);
    return toRecord(existing);
  }

  const entry: VaultEntry = {
    id: newId(),
    name,
    kind,
    provider: String(input.provider ?? 'geral').slice(0, 80),
    value,
    envVarName: String(input.envVarName ?? '').slice(0, 64),
    hint: String(input.hint ?? '').slice(0, 200),
    createdAt: now,
    updatedAt: now,
    lastUsedAt: null,
  };
  entries.push(entry);
  await writeEntries(entries);
  return toRecord(entry);
}

export async function deleteSecret(id: string): Promise<boolean> {
  const entries = await readEntries();
  const next = entries.filter((item) => item.id !== id);
  if (next.length === entries.length) return false;
  await writeEntries(next);
  return true;
}

/** Aplica os segredos como variáveis de ambiente para os provedores. */
export async function applySecretsToEnv(): Promise<{ applied: string[] }> {
  const entries = await readEntries();
  const applied: string[] = [];
  for (const entry of entries) {
    if (!entry.envVarName || !entry.value) continue;
    process.env[entry.envVarName] = entry.value;
    entry.lastUsedAt = new Date().toISOString();
    applied.push(entry.envVarName);
  }
  if (applied.length > 0) await writeEntries(entries);
  return { applied };
}
