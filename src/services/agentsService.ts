import type {
  AgentMission,
  AgentPublicProfile,
  ResearchReport,
} from '../types/agents';

interface ApiResponse {
  ok?: boolean;
  message?: string;
  error?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/agents${path}`, {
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
    throw new Error(data?.message || data?.error || `Falha na API de agentes (HTTP ${response.status}).`);
  }
  return data;
}

export const agentsService = {
  catalog(): Promise<{ agents: AgentPublicProfile[]; count: number }> {
    return request('/catalog');
  },

  missions(limit = 30): Promise<{ missions: AgentMission[] }> {
    return request(`/missions?limit=${limit}`);
  },

  research(limit = 10): Promise<{ reports: ResearchReport[] }> {
    return request(`/research?limit=${limit}`);
  },

  submitMission(input: { goal: string; mode?: string }): Promise<{ mission: AgentMission }> {
    return request('/mission', { method: 'POST', body: JSON.stringify(input) });
  },

  researchQuery(query: string): Promise<{ report: ResearchReport }> {
    return request('/research', { method: 'POST', body: JSON.stringify({ query }) });
  },

  status(): Promise<{ status: Record<string, unknown> }> {
    return request('/status');
  },
};
