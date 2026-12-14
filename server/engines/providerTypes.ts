import type {
  DeepWorksConfig,
  DeepWorksSelfPlan,
  DeepWorksTask,
  DeepWorksTokenUsage,
} from '../../src/types/deepworks';
import type { RawGeneratedFile } from '../../src/utils/deepworksSafety';

export interface ProjectExemplar {
  path: string;
  content: string;
}

export interface ProviderContext {
  task: DeepWorksTask;
  config: DeepWorksConfig;
  tree: string;
  readme: string;
  packageJson: string;
  exemplars: ProjectExemplar[];
  recentCommits: string[];
}

export interface GeneratedDraft {
  provider: 'gemini' | 'local';
  model: string;
  plan: string;
  commitMessage: string;
  files: RawGeneratedFile[];
  tokenUsage: DeepWorksTokenUsage | null;
}

export interface SelfPlanContext {
  config: DeepWorksConfig;
  tree: string;
  readme: string;
  packageJson: string;
  recentCommits: string[];
  existingTitles: string[];
}

export type SelfPlanDraft = DeepWorksSelfPlan;

export function estimateTokens(value: string): number {
  return Math.ceil(value.length / 4);
}
