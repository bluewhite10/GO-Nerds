import type { DeepWorksTokenUsage } from '../../src/types/deepworks';

export type ProviderProtocol =
  | 'google-gemini'
  | 'openai-compatible'
  | 'anthropic'
  | 'ollama';

export interface AIProviderConfig {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  envVarName: string;
  models: string[];
  enabled: boolean;
  builtIn: boolean;
}

/** Provedores conhecidos, prontos para receber tokens via variáveis de ambiente. */
export const KNOWN_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'google-gemini',
    name: 'Google Gemini',
    protocol: 'google-gemini',
    baseUrl: 'https://generativelanguage.googleapis.com',
    envVarName: 'GEMINI_API_KEY',
    models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    envVarName: 'OPENAI_API_KEY',
    models: ['gpt-5', 'o3-mini'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    envVarName: 'ANTHROPIC_API_KEY',
    models: ['claude-sonnet-4-5', 'claude-opus-4-1'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    envVarName: 'DEEPSEEK_API_KEY',
    models: ['deepseek-reasoner', 'deepseek-chat'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    envVarName: 'MISTRAL_API_KEY',
    models: ['codestral-latest', 'devstral-small-latest'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    envVarName: 'OPENROUTER_API_KEY',
    models: ['qwen/qwen3-coder', 'anthropic/claude-sonnet-4.5', 'deepseek/deepseek-r1'],
    enabled: true,
    builtIn: true,
  },
  {
    id: 'ollama',
    name: 'Ollama (local)',
    protocol: 'ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    envVarName: 'NONE',
    models: ['qwen2.5-coder', 'deepseek-r1'],
    enabled: true,
    builtIn: true,
  },
];

export interface ProviderStatus {
  id: string;
  name: string;
  protocol: ProviderProtocol;
  tokenConfigured: boolean;
  envVarName: string;
  models: string[];
  available: boolean;
}

export function statusOf(provider: AIProviderConfig): ProviderStatus {
  const token =
    provider.envVarName === 'NONE'
      ? 'local'
      : process.env[provider.envVarName]?.trim() || '';
  return {
    id: provider.id,
    name: provider.name,
    protocol: provider.protocol,
    tokenConfigured: provider.envVarName === 'NONE' || token.length > 0,
    envVarName: provider.envVarName,
    models: provider.models,
    available: provider.enabled && (provider.envVarName === 'NONE' || token.length > 0),
  };
}

export function allProviderStatuses(): ProviderStatus[] {
  return KNOWN_PROVIDERS.map(statusOf);
}

function parseJson(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim()) as Record<
      string,
      unknown
    >;
  } catch {
    const first = raw.indexOf('{');
    const last = raw.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(raw.slice(first, last + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export interface GenerateOptions {
  provider: AIProviderConfig;
  model: string;
  system: string;
  prompt: string;
  timeoutMs?: number;
}

export interface GenerateResult {
  text: string;
  data: Record<string, unknown> | null;
  usage: DeepWorksTokenUsage;
  providerId: string;
  model: string;
}

/** Gera texto (e tenta JSON) com qualquer provedor configurado. */
export async function generateWithProvider(options: GenerateOptions): Promise<GenerateResult> {
  const { provider, model, system, prompt } = options;
  const timeoutMs = options.timeoutMs ?? 90_000;
  const envKey = provider.envVarName;
  const token = envKey === 'NONE' ? '' : process.env[envKey]?.trim() || '';
  if (envKey !== 'NONE' && !token) {
    throw new Error(`${envKey} não configurada. Adicione o token na plataforma.`);
  }

  const base = provider.baseUrl.replace(/\/+$/, '');
  let endpoint = '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (provider.protocol === 'anthropic') {
    endpoint = `${base}/v1/messages`;
    headers['x-api-key'] = token;
    headers['anthropic-version'] = '2023-06-01';
  } else if (provider.protocol === 'google-gemini') {
    endpoint = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    headers['x-goog-api-key'] = token;
  } else {
    endpoint = base.endsWith('/v1')
      ? `${base}/chat/completions`
      : `${base}/v1/chat/completions`;
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let body: Record<string, unknown>;
  if (provider.protocol === 'anthropic') {
    body = {
      model,
      max_tokens: 8192,
      system,
      messages: [{ role: 'user', content: prompt }],
    };
  } else if (provider.protocol === 'google-gemini') {
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.35 },
    };
  } else {
    body = {
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      temperature: 0.35,
    };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    const error = (data.error as { message?: string } | undefined)?.message;
    throw new Error(error || `HTTP ${response.status} em ${provider.name}`);
  }

  let text = '';
  let promptTokens = Math.ceil((system + prompt).length / 4);
  let outputTokens = 0;

  if (provider.protocol === 'anthropic') {
    const content = data.content as Array<{ text?: string }> | undefined;
    text = content?.map((item) => item.text ?? '').join('') ?? '';
    const usage = data.usage as { input_tokens?: number; output_tokens?: number } | undefined;
    promptTokens = usage?.input_tokens ?? promptTokens;
    outputTokens = usage?.output_tokens ?? Math.ceil(text.length / 4);
  } else if (provider.protocol === 'google-gemini') {
    const candidates = data.candidates as Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    text =
      candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
    const usage = data.usageMetadata as {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    } | undefined;
    promptTokens = usage?.promptTokenCount ?? promptTokens;
    outputTokens = usage?.candidatesTokenCount ?? Math.ceil(text.length / 4);
  } else {
    const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
    text = choices?.[0]?.message?.content ?? '';
    const usage = data.usage as {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    } | undefined;
    promptTokens = usage?.prompt_tokens ?? promptTokens;
    outputTokens = usage?.completion_tokens ?? Math.ceil(text.length / 4);
  }

  return {
    text,
    data: parseJson(text),
    usage: {
      promptTokens,
      outputTokens,
      totalTokens: promptTokens + outputTokens,
      exactFromProvider: true,
    },
    providerId: provider.id,
    model,
  };
}

export function findProvider(id: string): AIProviderConfig | undefined {
  const value = id.trim().toLowerCase();
  return KNOWN_PROVIDERS.find(
    (provider) => provider.id === value || provider.name.toLowerCase() === value,
  );
}
