import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { DeepWorksSelfPlan, DeepWorksTokenUsage } from '../../src/types/deepworks';
import { getGeminiApiKey } from './env';
import { buildDeepEngineeringPrompt } from './deepEngineering';
import { getLearningContext } from './learningEngine';
import { buildBooksKnowledge } from './programmingBooks';
import {
  estimateTokens,
  type GeneratedDraft,
  type ProviderContext,
  type SelfPlanContext,
} from './providerTypes';

const HYDROGEN = 'gemini-4-hydrogen';
const LITE = 'gemini-3.5-flash-lite';

let client: GoogleGenAI | null = null;
let clientKey = '';

function getClient(): GoogleGenAI {
  const key = getGeminiApiKey();
  if (!key) {
    throw new Error('GEMINI_API_KEY não configurada. O motor local será usado como fallback.');
  }
  if (!client || clientKey !== key) {
    client = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'dragao-azul-deepworks' } },
    });
    clientKey = key;
  }
  return client;
}

const FILE_SCHEMA = {
  type: Type.OBJECT,
  required: ['path', 'action', 'summary', 'content'],
  properties: {
    path: { type: Type.STRING, description: 'Caminho relativo permitido, ex: src/components/generated/Card.tsx' },
    action: { type: Type.STRING, description: 'create ou update' },
    summary: { type: Type.STRING, description: 'Resumo curto da mudança' },
    content: { type: Type.STRING, description: 'Conteúdo completo do arquivo' },
  },
};

const GENERATION_SCHEMA = {
  type: Type.OBJECT,
  required: ['plan', 'commitMessage', 'files'],
  properties: {
    plan: { type: Type.STRING, description: 'Plano técnico em português, no máximo 6 linhas' },
    commitMessage: { type: Type.STRING, description: 'Mensagem de commit curta em português' },
    files: { type: Type.ARRAY, items: FILE_SCHEMA },
    notes: { type: Type.STRING, description: 'Observações opcionais' },
  },
};

const SELF_PLAN_SCHEMA = {
  type: Type.OBJECT,
  required: ['title', 'prompt', 'kind', 'rationale'],
  properties: {
    title: { type: Type.STRING },
    prompt: { type: Type.STRING },
    kind: { type: Type.STRING, description: 'component, module, test ou docs' },
    rationale: { type: Type.STRING },
  },
};

function parseModelJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

interface GeminiCallResult {
  raw: string;
  usage: DeepWorksTokenUsage;
}

async function callOnce(
  model: string,
  systemInstruction: string,
  contents: string,
  responseSchema: Record<string, unknown>,
  timeoutMs: number,
): Promise<GeminiCallResult> {
  const config: Record<string, unknown> = {
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema,
    temperature: 0.35,
    maxOutputTokens: 32_768,
  };
  if (model === HYDROGEN) {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  const response = await Promise.race([
    getClient().models.generateContent({
      model,
      contents,
      config,
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`TIMEOUT_${model}`)), timeoutMs),
    ),
  ]);

  const raw = (response.text ?? '').trim();
  const meta = response.usageMetadata;
  const promptTokens = meta?.promptTokenCount ?? estimateTokens(systemInstruction + contents);
  const outputTokens = meta?.candidatesTokenCount ?? estimateTokens(raw);
  return {
    raw,
    usage: {
      promptTokens,
      outputTokens,
      totalTokens: meta?.totalTokenCount ?? promptTokens + outputTokens,
      exactFromProvider: Boolean(meta?.totalTokenCount),
    },
  };
}

function truncate(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, maxChars)}\n[... truncado ...]`;
}

async function buildSystemPrompt(context: ProviderContext): Promise<string> {
  const { task, config } = context;
  const learning = await getLearningContext(12);
  const selfRules =
    task.source === 'self'
      ? `
MODO AUTÔNOMO (OBRIGATÓRIO):
- Crie SOMENTE arquivos NOVOS em src/components/generated/, src/utils/generated/, src/data/generated/ ou docs/generated/.
- action deve ser sempre "create".
- Nunca altere arquivos existentes.`
      : `
MODO SUPERVISIONADO:
- Você pode criar arquivos novos nas pastas permitidas e atualizar arquivos existentes que não estejam na lista proibida.
- Se atualizar um arquivo, envie o conteúdo COMPLETO, preservando o comportamento existente.`;

  return `Você é o DeepWorks Core, motor sênior de geração de código da plataforma DRAGÃO AZUL - BLUE.
Gere uma entrega pequena, completa e compilável. Responda apenas no JSON do schema.

${buildDeepEngineeringPrompt()}

${buildBooksKnowledge(6000)}

${learning}

CONTEXTO DO PROJETO:
- React 19 + Vite 8 + TypeScript 7 estrito + Tailwind CSS 4 + Express 4 no mesmo repositório.
- Interface em português do Brasil, classes Tailwind e ícones lucide-react.
- Estilo do código: aspas simples, ponto e vírgula, imports relativos, componentes funcionais exportados por nome e default.
- Não instale dependências novas. Use apenas o que já está no package.json.

REGRAS DE SEGURANÇA (violação invalida a entrega):
- Caminhos permitidos: src/**, docs/**, public/**.
- Proibido tocar em: package.json, tsconfig.json, vite.config.ts, server.ts, index.html, src/App.tsx, src/main.tsx, src/index.css, src/firebase.ts, src/contexts/**, scripts/**, server/**, node_modules/**, .env*, .git/**.
- Nunca inclua segredos, tokens ou chaves.
- Nunca use child_process, eval, new Function ou @ts-ignore/@ts-nocheck.
- Máximo de ${config.maxFilesPerRun} arquivos.
${selfRules}

FORMATO (resposta JSON obrigatória):
- plan: plano técnico em português com causa raiz, abordagem, arquivos afetados e riscos (máx. 8 linhas).
- commitMessage: mensagem curta em português, sem quebra de linha.
- files: lista de arquivos com path, action (create/update), summary e content completo.
- notes: observações opcionais, incluindo as lições de engenharia aplicadas.`;
}

function buildUserPrompt(context: ProviderContext): string {
  const { task } = context;
  const exemplars = context.exemplars
    .map((item) => `--- ${item.path} ---\n${truncate(item.content, 3_600)}`)
    .join('\n\n');

  return `TAREFA ${task.id}
Título: ${task.title}
Tipo: ${task.kind}
Origem: ${task.source === 'self' ? 'autônoma' : 'usuário'}
Instrução:
${task.prompt}

ÁRVORE DO PROJETO (parcial):
${truncate(context.tree, 6_000)}

PACKAGE.JSON:
${truncate(context.packageJson, 3_000)}

README (trecho):
${truncate(context.readme, 2_600)}

COMMITS RECENTES:
${truncate(context.recentCommits.join('\n'), 1_200)}

ARQUIVOS DE REFERÊNCIA DE ESTILO:
${exemplars || '(nenhum exemplo disponível)'}

Gere a menor entrega que cumpra a tarefa com qualidade de produção.`;
}

export async function generateDraftWithGemini(context: ProviderContext): Promise<GeneratedDraft> {
  const selected = context.config.model;
  const candidates = Array.from(new Set([selected, HYDROGEN, LITE]));
  const system = await buildSystemPrompt(context);
  const contents = buildUserPrompt(context);
  const errors: string[] = [];

  for (const [index, model] of candidates.entries()) {
    const timeoutMs = model === HYDROGEN ? 90_000 : 60_000;
    try {
      const result = await callOnce(model, system, contents, GENERATION_SCHEMA, timeoutMs);
      const parsed = parseModelJson(result.raw);
      if (!parsed) {
        errors.push(`${model}: JSON inválido.`);
        continue;
      }
      const files = Array.isArray(parsed.files) ? parsed.files : [];
      if (files.length === 0) {
        errors.push(`${model}: nenhum arquivo retornado.`);
        continue;
      }
      return {
        provider: 'gemini',
        model,
        plan: typeof parsed.plan === 'string' ? parsed.plan.slice(0, 2_000) : '',
        commitMessage:
          typeof parsed.commitMessage === 'string' && parsed.commitMessage.trim()
            ? parsed.commitMessage.trim().slice(0, 180)
            : `DeepWorks: ${context.task.title}`,
        files: files as GeneratedDraft['files'],
        tokenUsage: result.usage,
      };
    } catch (error) {
      errors.push(`${model}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (index === 0 && candidates.length > 1) {
      // First failure falls back to the fast model; keep the next iteration.
    }
  }

  throw new Error(`Gemini indisponível: ${errors.join(' | ').slice(0, 900)}`);
}

async function buildSelfPlanSystemPrompt(): Promise<string> {
  const learning = await getLearningContext(8);
  return `Você é o Blue Architect, planejador autônomo da plataforma DRAGÃO AZUL - BLUE.
Sua função é propor UMA melhoria pequena e segura que gere projeto correto, limpo, bonito e livre de bugs.

${buildDeepEngineeringPrompt()}

${learning}

RESTRIÇÕES:
- A tarefa deve criar apenas arquivos NOVOS em docs/generated/, src/components/generated/, src/utils/generated/ ou src/data/generated/.
- Nunca peça alteração de arquivos existentes, dependências novas, configuração, autenticação ou deploy.
- Prefira: documentação útil, testes de utilitários puros, componentes de apresentação autocontidos, ou utilitários que eliminem duplicação.
- A melhoria deve ter valor real: corrigir uma má prática, aumentar clareza, acessibilidade ou cobertura de testes.
- Escreva em português do Brasil.
- A instrução (prompt) deve ser concreta, com requisitos e critérios de aceite alinhados às regras de engenharia acima.
- Evite repetir títulos existentes.
Responda apenas no JSON do schema.`;
}

function buildSelfPlanUserPrompt(context: SelfPlanContext): string {
  return `PROJETO: DRAGÃO AZUL - BLUE (React 19 + Vite + TypeScript estrito + Tailwind + Express)
ÁRVORE (parcial):
${truncate(context.tree, 7_000)}

PACKAGE.JSON:
${truncate(context.packageJson, 2_500)}

README (trecho):
${truncate(context.readme, 2_500)}

COMMITS RECENTES:
${truncate(context.recentCommits.join('\n'), 1_200)}

TAREFAS JÁ PROPOSTAS (não repita):
${truncate(context.existingTitles.join('\n'), 2_000) || '(nenhuma)'}

Proponha uma melhoria pequena de alto valor, segura para auto-commit.`;
}

export async function planNextTaskWithGemini(
  context: SelfPlanContext,
): Promise<DeepWorksSelfPlan | null> {
  const system = await buildSelfPlanSystemPrompt();
  const contents = buildSelfPlanUserPrompt(context);
  try {
    const result = await callOnce(LITE, system, contents, SELF_PLAN_SCHEMA, 45_000);
    const parsed = parseModelJson(result.raw);
    if (!parsed) return null;
    const kind = parsed.kind === 'docs' || parsed.kind === 'test' || parsed.kind === 'module'
      ? parsed.kind
      : 'component';
    if (typeof parsed.title !== 'string' || typeof parsed.prompt !== 'string') return null;
    const title = parsed.title.trim().slice(0, 110);
    const prompt = parsed.prompt.trim().slice(0, 5_000);
    if (title.length < 8 || prompt.length < 40) return null;
    return {
      title,
      prompt,
      kind,
      rationale:
        typeof parsed.rationale === 'string' ? parsed.rationale.trim().slice(0, 500) : '',
    };
  } catch {
    return null;
  }
}
