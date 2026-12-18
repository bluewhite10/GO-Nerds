import { PROJECT_ROOT } from './paths';

/**
 * Integração Cloudflare do DRAGON CODER.
 * Usa a API REST v4 com token vindo do cofre/env.
 */

const API = 'https://api.cloudflare.com/client/v4';

export interface CloudflareZone {
  id: string;
  name: string;
  status: string;
  plan: string;
  nameservers: string[];
}

export interface DnsRecord {
  id: string;
  zoneId: string;
  type: string;
  name: string;
  content: string;
  proxied: boolean;
  ttl: number;
}

function token(): string {
  return (
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CF_API_TOKEN?.trim() ||
    ''
  );
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const key = token();
  if (!key) throw new Error('CLOUDFLARE_API_TOKEN não configurado. Guarde no Cofre.');
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await response.json()) as { success: boolean; result: T; errors?: Array<{ message: string }> };
  if (!response.ok || !data.success) {
    throw new Error(data.errors?.[0]?.message || `Cloudflare HTTP ${response.status}`);
  }
  return data.result;
}

export async function cloudflareStatus() {
  const key = token();
  if (!key) return { configured: false, authenticated: false, zones: 0 };
  try {
    const zones = await request<CloudflareZone[]>('/zones?per_page=1');
    return { configured: true, authenticated: true, zones: zones.length };
  } catch (error) {
    return {
      configured: true,
      authenticated: false,
      zones: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function listZones(): Promise<CloudflareZone[]> {
  const zones = await request<Array<Record<string, unknown>>>('/zones?per_page=50');
  return zones.map((zone) => ({
    id: String(zone.id ?? ''),
    name: String(zone.name ?? ''),
    status: String(zone.status ?? ''),
    plan: typeof zone.plan === 'object' ? String((zone.plan as { name?: string }).name ?? '') : '',
    nameservers: Array.isArray(zone.nameservers) ? zone.nameservers.map(String) : [],
  }));
}

export async function listDnsRecords(zoneId: string): Promise<DnsRecord[]> {
  const records = await request<Array<Record<string, unknown>>>(
    `/zones/${encodeURIComponent(zoneId)}/dns_records?per_page=100`,
  );
  return records.map((record) => ({
    id: String(record.id ?? ''),
    zoneId,
    type: String(record.type ?? ''),
    name: String(record.name ?? ''),
    content: String(record.content ?? ''),
    proxied: Boolean(record.proxied),
    ttl: Number(record.ttl ?? 0),
  }));
}

export async function createDnsRecord(input: {
  zoneId: string;
  type: string;
  name: string;
  content: string;
  proxied?: boolean;
  ttl?: number;
}): Promise<DnsRecord> {
  const record = await request<Record<string, unknown>>(
    `/zones/${encodeURIComponent(input.zoneId)}/dns_records`,
    {
      method: 'POST',
      body: JSON.stringify({
        type: input.type.toUpperCase(),
        name: input.name,
        content: input.content,
        proxied: input.proxied ?? false,
        ttl: input.ttl ?? 1,
      }),
    },
  );
  return {
    id: String(record.id ?? ''),
    zoneId: input.zoneId,
    type: String(record.type ?? ''),
    name: String(record.name ?? ''),
    content: String(record.content ?? ''),
    proxied: Boolean(record.proxied),
    ttl: Number(record.ttl ?? 0),
  };
}

export async function deleteDnsRecord(zoneId: string, recordId: string): Promise<boolean> {
  await request<{ id: string }>(
    `/zones/${encodeURIComponent(zoneId)}/dns_records/${encodeURIComponent(recordId)}`,
    { method: 'DELETE' },
  );
  return true;
}

export const PROJECT_ROOT_PATH = PROJECT_ROOT;
