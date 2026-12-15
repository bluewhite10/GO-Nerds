import type {
  AdaptationProfile,
  DeviceProfile,
  PlatformStats,
  PreviewSnapshot,
  Topic,
  TopicCategory,
  UserIdentity,
} from '../types/platform';

interface ApiResponse {
  ok?: boolean;
  message?: string;
  error?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/platform${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  let data: (T & ApiResponse) | null = null;
  try {
    data = (await response.json()) as T & ApiResponse;
  } catch {
    data = null;
  }
  if (!response.ok || !data || data.ok === false) {
    throw new Error(data?.message || data?.error || `Falha na API da plataforma (HTTP ${response.status}).`);
  }
  return data;
}

export const platformService = {
  stats(): Promise<{ stats: PlatformStats }> {
    return request('/stats');
  },

  categories(): Promise<{ categories: TopicCategory[] }> {
    return request('/categories');
  },

  ensureUser(handle: string, displayName?: string): Promise<{ user: UserIdentity }> {
    return request('/users', { method: 'POST', body: JSON.stringify({ handle, displayName }) });
  },

  users(limit = 100): Promise<{ users: UserIdentity[] }> {
    return request(`/users?limit=${limit}`);
  },

  registerDevice(input: {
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
  }): Promise<{ device: DeviceProfile; adaptation: AdaptationProfile }> {
    return request('/devices', { method: 'POST', body: JSON.stringify(input) });
  },

  devices(userId?: string): Promise<{ devices: DeviceProfile[] }> {
    return request(`/devices${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`);
  },

  topics(options: { category?: string; search?: string; limit?: number } = {}): Promise<{ topics: Topic[] }> {
    const params = new URLSearchParams();
    if (options.category) params.set('category', options.category);
    if (options.search) params.set('search', options.search);
    if (options.limit) params.set('limit', String(options.limit));
    const query = params.toString();
    return request(`/topics${query ? `?${query}` : ''}`);
  },

  createTopic(input: {
    title: string;
    summary: string;
    content: string;
    category: TopicCategory;
    tags?: string[];
    authorId?: string;
  }): Promise<{ topic: Topic }> {
    return request('/topics', { method: 'POST', body: JSON.stringify(input) });
  },

  savePreview(input: {
    id?: string;
    ownerId: string;
    title: string;
    html: string;
    css?: string;
    scripts?: string[];
    viewport?: { width: number; height: number };
    theme?: 'dark' | 'light';
    published?: boolean;
  }): Promise<{ preview: PreviewSnapshot }> {
    return request('/previews', { method: 'POST', body: JSON.stringify(input) });
  },

  previews(ownerId?: string): Promise<{ previews: PreviewSnapshot[] }> {
    return request(`/previews${ownerId ? `?ownerId=${encodeURIComponent(ownerId)}` : ''}`);
  },
};
