export type AgentId = 'architect' | 'core' | 'shield' | 'forge';

export interface AgentCapability {
  id: string;
  label: string;
  description: string;
}

export interface AgentPublicProfile {
  id: AgentId;
  legacyId: string;
  name: string;
  title: string;
  emoji: string;
  stageOrder: number;
  tagline: string;
  description: string;
  mindset: string;
  capabilities: AgentCapability[];
  specialties: string[];
  defaultMode: 'plan' | 'build';
  recommendedMission: string;
  endpoint: string;
}

export interface ResearchSource {
  id: string;
  kind: 'local' | 'web' | 'memory';
  title: string;
  locator: string;
  excerpt: string;
  relevance: number;
  collectedAt: string;
}

export interface ResearchReport {
  id: string;
  query: string;
  intent: string;
  objective: string;
  sources: ResearchSource[];
  summary: string;
  keyFindings: string[];
  recommendedApproach: string;
  createdAt: string;
  durationMs: number;
  provider: 'gemini' | 'local';
}

export type MissionStatus = 'queued' | 'researching' | 'planning' | 'building' | 'reviewing' | 'delivered' | 'failed';

export type MissionMode = 'auto' | 'plan' | 'build' | 'fix' | 'research';

export interface AgentMissionStep {
  agent: AgentId;
  status: 'pending' | 'running' | 'done' | 'failed';
  summary: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface AgentMission {
  id: string;
  goal: string;
  mode: MissionMode;
  requestedBy: 'api' | 'ui' | 'autonomous';
  status: MissionStatus;
  steps: AgentMissionStep[];
  researchId: string | null;
  runId: string | null;
  result: string;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentApiStatus {
  ok: boolean;
  version: string;
  agentsOnline: number;
  researchEngine: 'gemini' | 'local' | 'hybrid';
  missionsTotal: number;
  missionsActive: number;
  autonomous: boolean;
  generatedAt: string;
}

export interface AgentMissionInput {
  goal: string;
  mode?: MissionMode;
  requestedBy?: 'api' | 'ui';
  autoResearch?: boolean;
}
