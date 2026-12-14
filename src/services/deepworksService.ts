import type {
  DeepWorksConfig,
  DeepWorksCreateTaskInput,
  DeepWorksRun,
  DeepWorksSnapshot,
  DeepWorksTask,
} from '../types/deepworks';

interface ApiError {
  ok?: boolean;
  message?: string;
  error?: string;
}

export interface DeepWorksDaemonResult {
  ok: boolean;
  message: string;
  installed: boolean;
  running: boolean;
  pid: number | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/deepworks${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  let data: (T & ApiError) | null = null;
  try {
    data = (await response.json()) as T & ApiError;
  } catch {
    data = null;
  }
  if (!response.ok || !data || data.ok === false) {
    const message =
      data?.message ||
      data?.error ||
      `Falha na API do DeepWorks (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return data;
}

export const deepworksService = {
  async snapshot(): Promise<DeepWorksSnapshot> {
    const data = await request<DeepWorksSnapshot & { ok: true }>('/snapshot');
    return { status: data.status, tasks: data.tasks, runs: data.runs, log: data.log };
  },

  createTask(
    input: DeepWorksCreateTaskInput,
    runNow = true,
  ): Promise<{ task: DeepWorksTask; triggered: boolean }> {
    return request('/tasks', {
      method: 'POST',
      body: JSON.stringify({ ...input, runNow }),
    });
  },

  retryTask(taskId: string): Promise<{ task: DeepWorksTask }> {
    return request(`/tasks/${encodeURIComponent(taskId)}/retry`, { method: 'POST' });
  },

  deleteTask(taskId: string): Promise<{ ok: true }> {
    return request(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' });
  },

  runNow(): Promise<{ ok: true; message: string }> {
    return request('/run', { method: 'POST' });
  },

  updateConfig(patch: Partial<DeepWorksConfig>): Promise<{ config: DeepWorksConfig }> {
    return request('/config', { method: 'POST', body: JSON.stringify(patch) });
  },

  daemonAction(
    action: 'install' | 'start' | 'stop' | 'uninstall',
  ): Promise<{ result: DeepWorksDaemonResult }> {
    return request(`/daemon/${action}`, { method: 'POST' });
  },

  getRun(runId: string): Promise<{ run: DeepWorksRun }> {
    return request(`/runs/${encodeURIComponent(runId)}`);
  },
};
