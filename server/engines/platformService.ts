import type {
  AdaptationProfile,
  CreateTopicInput,
  DeviceProfile,
  PlatformStats,
  PreviewSnapshot,
  RegisterDeviceInput,
  Topic,
  TopicCategory,
  UserIdentity,
} from '../../src/types/platform';
import { Collection, uniqueId } from './database';

const users = new Collection<UserIdentity>('users');
const devices = new Collection<DeviceProfile>('devices');
const topics = new Collection<Topic>('topics');
const previews = new Collection<PreviewSnapshot>('previews');
const adaptations = new Collection<AdaptationProfile>('adaptations', 'deviceId');

export const TOPIC_CATEGORIES: TopicCategory[] = [
  'programacao',
  'arquitetura',
  'bugfix',
  'seguranca',
  'testes',
  'ui',
  'dados',
  'infra',
  'negocio',
  'geral',
];

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Cria ou recupera um usuário pelo handle (ID único legível). */
export async function ensureUser(input: { handle: string; displayName?: string }): Promise<UserIdentity> {
  const handle = slugify(input.handle || 'usuario') || `usuario-${Date.now().toString(36)}`;
  const existing = (await users.all()).find((user) => user.handle === handle);
  if (existing) {
    return users.update(existing.id, { lastSeenAt: new Date().toISOString() }) as Promise<UserIdentity>;
  }
  const now = new Date().toISOString();
  return users.insert({
    id: uniqueId('usr'),
    handle,
    displayName: input.displayName?.trim().slice(0, 120) || handle,
    createdAt: now,
    lastSeenAt: now,
    deviceIds: [],
    topicsAuthored: 0,
    reputation: 0,
  });
}

export async function getUser(idOrHandle: string): Promise<UserIdentity | null> {
  const all = await users.all();
  return (
    all.find((user) => user.id === idOrHandle || user.handle === idOrHandle) ?? null
  );
}

export async function listUsers(limit = 100): Promise<UserIdentity[]> {
  const all = await users.all();
  return all
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, Math.max(1, Math.min(500, limit)));
}

/** Registra/atualiza um dispositivo e devolve seu perfil de adaptação. */
export async function registerDevice(
  input: RegisterDeviceInput,
): Promise<{ device: DeviceProfile; adaptation: AdaptationProfile }> {
  const user = await getUser(input.userId);
  if (!user) throw new Error('Usuário não encontrado.');

  const now = new Date().toISOString();
  const existing = (await devices.all()).find(
    (device) =>
      device.userId === user.id &&
      device.platform === (input.platform ?? 'unknown') &&
      Math.abs(device.screenWidth - (input.screenWidth ?? 0)) < 2 &&
      Math.abs(device.screenHeight - (input.screenHeight ?? 0)) < 2,
  );

  const device: DeviceProfile = {
    id: existing?.id ?? uniqueId('dev'),
    userId: user.id,
    label: input.label?.trim().slice(0, 80) || existing?.label || 'Dispositivo',
    platform: input.platform ?? 'unknown',
    screenWidth: Math.max(240, Math.min(7680, Number(input.screenWidth) || 1280)),
    screenHeight: Math.max(240, Math.min(4320, Number(input.screenHeight) || 800)),
    pixelRatio: Math.max(1, Math.min(4, Number(input.pixelRatio) || 1)),
    theme: input.theme ?? 'dark',
    reducedMotion: Boolean(input.reducedMotion),
    touch: Boolean(input.touch),
    language: input.language ?? 'pt-BR',
    capabilities: Array.isArray(input.capabilities)
      ? input.capabilities.slice(0, 30).map((item) => String(item).slice(0, 40))
      : [],
    firstSeenAt: existing?.firstSeenAt ?? now,
    lastSeenAt: now,
  };

  const saved = (await devices.upsert(device)) as DeviceProfile;
  if (!user.deviceIds.includes(saved.id)) {
    await users.update(user.id, { deviceIds: [...user.deviceIds, saved.id] });
  }

  const adaptation = await adaptDevice(saved.id);
  return { device: saved, adaptation };
}

/** Calcula automaticamente a melhor adaptação para o dispositivo. */
export async function adaptDevice(deviceId: string): Promise<AdaptationProfile> {
  const device = await devices.find(deviceId);
  if (!device) throw new Error('Dispositivo não encontrado.');

  const width = device.screenWidth;
  const layout: AdaptationProfile['layout'] =
    width < 640 ? 'compact' : width < 1280 ? 'comfortable' : 'spacious';
  const columns = width < 640 ? 1 : width < 1024 ? 2 : width < 1600 ? 3 : 4;
  const fontSize = width < 640 ? 13 : width < 1280 ? 14 : 15;
  const previewMode: AdaptationProfile['previewMode'] =
    width < 640 ? 'modal' : width < 1024 ? 'inline' : 'sidebar';
  const density: AdaptationProfile['density'] = width < 640 ? 'cozy' : 'dense';

  const profile: AdaptationProfile = {
    deviceId,
    layout,
    columns,
    fontSize,
    previewMode,
    density,
    features: {
      animations: !device.reducedMotion,
      shadows: width >= 768,
      gridBackground: width >= 1024,
      threeD: width >= 1024 && !device.reducedMotion,
      autoPreview: true,
      voice: device.capabilities.includes('speech'),
      offline: true,
    },
    updatedAt: new Date().toISOString(),
  };
  return adaptations.upsert(profile) as Promise<AdaptationProfile>;
}

export async function getAdaptation(deviceId: string): Promise<AdaptationProfile | null> {
  return adaptations.find(deviceId);
}

export async function listDevices(userId?: string, limit = 100): Promise<DeviceProfile[]> {
  const all = await devices.all();
  const filtered = userId ? all.filter((device) => device.userId === userId) : all;
  return filtered
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, Math.max(1, Math.min(500, limit)));
}

/** Cria um tópico de conhecimento com ID único. */
export async function createTopic(input: CreateTopicInput): Promise<Topic> {
  const author = input.authorId ? await getUser(input.authorId) : null;
  const title = input.title.trim().slice(0, 160);
  if (title.length < 3) throw new Error('Título muito curto.');
  if (!TOPIC_CATEGORIES.includes(input.category)) throw new Error('Categoria inválida.');

  const now = new Date().toISOString();
  const slug = `${slugify(title) || 'topico'}-${Date.now().toString(36).slice(-5)}`;
  return topics.insert({
    id: uniqueId('tpc'),
    slug,
    title,
    summary: input.summary.trim().slice(0, 500),
    content: input.content.trim().slice(0, 60_000),
    category: input.category,
    tags: Array.isArray(input.tags)
      ? input.tags.slice(0, 20).map((tag) => String(tag).trim().slice(0, 40)).filter(Boolean)
      : [],
    authorId: author?.id ?? 'system',
    createdAt: now,
    updatedAt: now,
    views: 0,
    helpful: 0,
  });
}

export async function listTopics(
  options: { category?: TopicCategory; search?: string; limit?: number } = {},
): Promise<Topic[]> {
  const all = await topics.all();
  const search = (options.search ?? '').trim().toLowerCase();
  const filtered = all.filter((topic) => {
    if (options.category && topic.category !== options.category) return false;
    if (!search) return true;
    return [topic.title, topic.summary, topic.content, ...topic.tags]
      .join(' ')
      .toLowerCase()
      .includes(search);
  });
  return filtered
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, Math.max(1, Math.min(200, options.limit ?? 50)));
}

export async function getTopic(idOrSlug: string): Promise<Topic | null> {
  const all = await topics.all();
  return all.find((topic) => topic.id === idOrSlug || topic.slug === idOrSlug) ?? null;
}

export async function interactTopic(id: string, kind: 'view' | 'helpful'): Promise<Topic | null> {
  const topic = await getTopic(id);
  if (!topic) return null;
  return topics.update(topic.id, {
    views: topic.views + (kind === 'view' ? 1 : 0),
    helpful: topic.helpful + (kind === 'helpful' ? 1 : 0),
  }) as Promise<Topic>;
}

/** Cria/atualiza um preview ampliado (HTML/CSS/JS + viewport). */
export async function savePreview(input: {
  id?: string;
  ownerId: string;
  title: string;
  html: string;
  css?: string;
  scripts?: string[];
  viewport?: { width: number; height: number };
  theme?: 'dark' | 'light';
  published?: boolean;
}): Promise<PreviewSnapshot> {
  const owner = await getUser(input.ownerId);
  if (!owner) throw new Error('Usuário não encontrado.');
  const now = new Date().toISOString();
  const existing = input.id ? await previews.find(input.id) : null;

  const snapshot: PreviewSnapshot = {
    id: existing?.id ?? uniqueId('prv'),
    ownerId: owner.id,
    title: input.title.trim().slice(0, 160) || 'Preview',
    html: input.html.slice(0, 500_000),
    css: (input.css ?? '').slice(0, 300_000),
    scripts: Array.isArray(input.scripts)
      ? input.scripts.slice(0, 40).map((script) => script.slice(0, 100_000))
      : [],
    viewport: {
      width: Math.max(200, Math.min(4096, Number(input.viewport?.width) || 1280)),
      height: Math.max(200, Math.min(4096, Number(input.viewport?.height) || 800)),
    },
    theme: input.theme ?? 'dark',
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    version: (existing?.version ?? 0) + 1,
    published: Boolean(input.published),
  };
  return previews.upsert(snapshot) as Promise<PreviewSnapshot>;
}

export async function listPreviews(ownerId?: string, limit = 50): Promise<PreviewSnapshot[]> {
  const all = await previews.all();
  const filtered = ownerId ? all.filter((item) => item.ownerId === ownerId) : all;
  return filtered
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, Math.max(1, Math.min(200, limit)));
}

export async function getPreview(id: string): Promise<PreviewSnapshot | null> {
  return previews.find(id);
}

export async function platformStats(): Promise<PlatformStats> {
  const [allUsers, allDevices, allTopics, allPreviews] = await Promise.all([
    users.all(),
    devices.all(),
    topics.all(),
    previews.all(),
  ]);
  return {
    ok: true,
    users: allUsers.length,
    devices: allDevices.length,
    topics: allTopics.length,
    previews: allPreviews.length,
    totalViews: allTopics.reduce((sum, topic) => sum + topic.views, 0),
    categories: TOPIC_CATEGORIES,
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
  };
}
