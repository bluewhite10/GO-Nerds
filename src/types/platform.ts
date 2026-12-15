export type TopicCategory =
  | 'programacao'
  | 'arquitetura'
  | 'bugfix'
  | 'seguranca'
  | 'testes'
  | 'ui'
  | 'dados'
  | 'infra'
  | 'negocio'
  | 'geral';

export interface Topic {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: TopicCategory;
  tags: string[];
  authorId: string;
  createdAt: string;
  updatedAt: string;
  views: number;
  helpful: number;
}

export interface UserIdentity {
  id: string;
  handle: string;
  displayName: string;
  createdAt: string;
  lastSeenAt: string;
  deviceIds: string[];
  topicsAuthored: number;
  reputation: number;
}

export interface DeviceProfile {
  id: string;
  userId: string;
  label: string;
  platform: string;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  theme: 'dark' | 'light';
  reducedMotion: boolean;
  touch: boolean;
  language: string;
  capabilities: string[];
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface AdaptationProfile {
  deviceId: string;
  layout: 'compact' | 'comfortable' | 'spacious';
  columns: number;
  fontSize: number;
  previewMode: 'inline' | 'modal' | 'sidebar';
  density: 'cozy' | 'dense';
  features: Record<string, boolean>;
  updatedAt: string;
}

export interface PreviewSnapshot {
  id: string;
  ownerId: string;
  title: string;
  html: string;
  css: string;
  scripts: string[];
  viewport: { width: number; height: number };
  theme: 'dark' | 'light';
  createdAt: string;
  updatedAt: string;
  version: number;
  published: boolean;
}

export interface PlatformStats {
  ok: boolean;
  users: number;
  devices: number;
  topics: number;
  previews: number;
  totalViews: number;
  categories: TopicCategory[];
  version: string;
  generatedAt: string;
}

export interface CreateTopicInput {
  title: string;
  summary: string;
  content: string;
  category: TopicCategory;
  tags?: string[];
  authorId?: string;
}

export interface RegisterDeviceInput {
  userId: string;
  label?: string;
  platform?: string;
  screenWidth?: number;
  screenHeight?: number;
  pixelRatio?: number;
  theme?: 'dark' | 'light';
  reducedMotion?: boolean;
  touch?: boolean;
  language?: string;
  capabilities?: string[];
}
