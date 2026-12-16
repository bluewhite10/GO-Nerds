/**
 * Whitecode — a linguagem-grupo do DRAGON CODER.
 *
 * Um Whitecode é um script que concentra várias linguagens (HTML, CSS, JS, TS,
 * Python, SQL, etc.) em blocos nomeados e os concatena em um único arquivo
 * executável/shareable. Grupos diferentes podem ser combinados em um novo script.
 */

export type WhiteLanguage =
  | 'html'
  | 'css'
  | 'javascript'
  | 'typescript'
  | 'tsx'
  | 'python'
  | 'sql'
  | 'json'
  | 'markdown'
  | 'shell'
  | 'text';

export const WHITE_LANGUAGES: WhiteLanguage[] = [
  'html',
  'css',
  'javascript',
  'typescript',
  'tsx',
  'python',
  'sql',
  'json',
  'markdown',
  'shell',
  'text',
];

export interface WhiteBlock {
  id: string;
  language: WhiteLanguage;
  name: string;
  content: string;
  enabled: boolean;
  order: number;
}

export interface WhiteGroup {
  id: string;
  name: string;
  description: string;
  blocks: WhiteBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface WhiteScript {
  id: string;
  name: string;
  version: number;
  groups: WhiteGroup[];
  output: string;
  createdAt: string;
  updatedAt: string;
  published: boolean;
}

export interface ComposeInput {
  name: string;
  blocks: Array<{
    language: WhiteLanguage;
    name: string;
    content: string;
    enabled?: boolean;
  }>;
}

export interface IntentAnalysis {
  raw: string;
  normalized: string;
  intent: 'create' | 'fix' | 'improve' | 'explain' | 'convert' | 'compose' | 'deploy' | 'ask';
  confidence: number;
  targetLanguage: WhiteLanguage | 'auto';
  actionVerbs: string[];
  clues: string[];
  suggestedPrompt: string;
  agent: 'architect' | 'core' | 'shield' | 'forge' | 'outono';
  needsClarification: boolean;
  clarification?: string;
}
