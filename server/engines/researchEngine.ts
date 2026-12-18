/*========================================================================
 * Motor de Pesquisa do DRAGÃO AZUL - BLUE
 *======================================================================
 * Research local-first: primeiro varre o projeto (sem internet/token).
 * Se não achar suficiente, usa o OUTONO research (Gemini/local).
 * O agente pesquisa sozinho usando o OUTONO como motor de fundo.
 *====================================================================*/

import fsp from 'node:fs/promises';
import path from 'node:path';
import type { ResearchReport, ResearchSource } from '../../src/types/agents';
import { PROJECT_ROOT, toPosixPath } from './paths';
import { getRecentCommits } from './git';

const MAX_SOURCES = 12;
const MAX_EXCERPT = 900;

const RESEARCH_SCHEMA = {
  type: 'object',
  required: ['intent', 'objective', 'summary', 'keyFindings', 'recommendedApproach'],
  properties: {
    intent: { type: 'string', description: 'O que o usuário realmente quer, em uma frase.' },
    objective: { type: 'string', description: 'Objetivo técnico concreto e verificável.' },
    summary: { type: 'string', description: 'Resumo do que foi reunido para resolver o pedido.' },
    keyFindings: {
      type: 'array',
      items: { type: 'string' },
      description: 'Descobertas acionáveis sobre o projeto.',
    },
    recommendedApproach: {
      type: 'string',
      description: 'Abordagem recomendada passo a passo para os agentes.',
    },
  },
};

/** Schema JSON Schema compatível (para Gemini quando disponível). */
const GEMINI_RESEARCH_SCHEMA = {
  type: 'object',
  required: ['intent', 'objective', 'summary', 'keyFindings', 'recommendedApproach'],
  properties: {
    intent: { type: 'string' },
    objective: { type: 'string' },
    summary: { type: 'string' },
    keyFindings: { type: 'array', items: { type: 'string' } },
    recommendedApproach: { type: 'string' },
  },
};

/** Termos excluídos da busca no projeto. */
const SEARCH_EXCLUDED = new Set([
  'node_modules',
  '.git',
  'dist',
  'dev-dist',
  '.deepworks',
  '.dragao-azul-data',
  '.aistudio',
  'coverage',
]);

/**──────────────────────────────────────────────────────────────────────
 * Busca local determinística: varre o projeto e pontua arquivos por relevância.
 *──────────────────────────────────────────────────────────────────────*/
export async function searchLocalProject(
  query: string,
  provided?: Array<{ path: string; content?: string }>,
): Promise<Array<{ relative: string; score: number; excerpt: string }>> {
  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9À-ÿ\s-]/g, ' ')
    .split(/\s+/)
    .filter((term) => term.length > 2);
  const results: Array<{ relative: string; score: number; excerpt: string }> = [];

  const scoreText = (text: string): number => {
    const lower = text.toLowerCase();
    return terms.reduce((score, term) => (lower.includes(term) ? score + 1 : score), 0);
  };

  if (provided && provided.length > 0) {
    for (const file of provided.slice(0, 20)) {
      const content = file.content ?? '';
      const score = scoreText(file.path) * 3 + scoreText(content);
      results.push({
        relative: file.path,
        score,
        excerpt: content.slice(0, MAX_EXCERPT),
      });
    }
  } else {
    const walk = async (directory: string, depth: number): Promise<void> => {
      if (depth > 6 || results.length >= 120) return;
      let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }> = [];
      try {
        entries = await fsp.readdir(directory, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (SEARCH_EXCLUDED.has(entry.name) || entry.name.startsWith('.')) continue;
        const full = path.join(directory, entry.name);
        const relative = toPosixPath(path.relative(PROJECT_ROOT, full));
        if (entry.isDirectory()) {
          await walk(full, depth + 1);
        } else if (entry.isFile()) {
          if (
            !/\.(ts|tsx|css|md|json|js|mjs|html)$/i.test(entry.name) &&
            entry.name !== 'package.json'
          )
            continue;
          if (entry.name.endsWith('.tsbuildinfo')) continue;
          let content = '';
          try {
            content = (await fsp.readFile(full, 'utf8')).slice(0, 12_000);
          } catch {
            continue;
          }
          const score = scoreText(relative) * 3 + scoreText(content);
          results.push({ relative, score, excerpt: content.slice(0, MAX_EXCERPT) });
        }
        if (results.length >= 120) return;
      }
    };
    await walk(PROJECT_ROOT, 0);
  }

  return results
    .sort((a, b) => b.score - a.score || a.relative.localeCompare(b.relative))
    .slice(0, MAX_SOURCES);
}

/**──────────────────────────────────────────────────────────────────────
 * Reasoning local a partir dos arquivos encontrados.
 * Usado quando não há Gemini key ou como fallback primário.
 *──────────────────────────────────────────────────────────────────────*/
function localReasoning(
  query: string,
  sources: Array<{ relative: string; score: number; excerpt: string }>,
): Omit<ResearchReport, 'id' | 'query' | 'createdAt' | 'durationMs' | 'provider' | 'sources'> {
  const top = sources.slice(0, 5).map((item) => item.relative);
  return {
    intent: `Resolver: ${query}`,
    objective:
      'Entregar uma solução correta, limpa e validada para o pedido do usuário.',
    summary: `Foram coletados ${sources.length} arquivos relevantes do projeto. Os mais promissores: ${
      top.join(', ') || 'nenhum arquivo de código encontrado'
    }.`,
    keyFindings: top.map((file) => `Arquivo relevante localizado: ${file}`),
    recommendedApproach: [
      '1. Confirmar a causa raiz com base nos arquivos coletados.',
      '2. Blue Architect define o plano e os arquivos afetados.',
      '3. Blue Core implementa a menor mudança correta.',
      '4. Blue Shield audita bugs e segurança.',
      '5. Blue Forge valida typecheck e testes antes do commit.',
    ].join('\n'),
  };
}

/**──────────────────────────────────────────────────────────────────────
 * Reasoning via Gemini (quando chave configurada).
 * Timeout de 60s — se timed out, cai para o local.
 *──────────────────────────────────────────────────────────────────────*/
async function geminiReasoning(
  query: string,
  sources: Array<{ relative: string; score: number; excerpt: string }>,
  commits: string[],
): Promise<Omit<ResearchReport, 'id' | 'query' | 'createdAt' | 'durationMs' | 'provider' | 'sources'>> {
  // Verifica se tem chave Gemini
  try {
    const { isGeminiKeyConfigured, getGeminiApiKey } = await import('./env');
    if (!isGeminiKeyConfigured()) {
      throw new Error('Sem chave Gemini configurada');
    }
  } catch {
    throw new Error('Sem chave Gemini');
  }

  const key = (await import('./env')).getGeminiApiKey();
  const { GoogleGenAI, Type } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: key });

  const context = sources
    .map((item) => `--- ${item.relative} (relevância ${item.score}) ---\n${item.excerpt}`)
    .join('\n\n');

  const system =
    'Você é o motor de pesquisa do DRAGÃO AZUL - BLUE. Analise o pedido do usuário e os dados coletados do projeto para produzir um relatório de inteligência acionável para os 4 agentes (Architect, Core, Shield, Forge). Seja rigoroso, objetivo e em português do Brasil. Identifique a intenção real, o objetivo verificável, descobertas acionáveis e a abordagem recomendada. Não invente arquivos que não estão no contexto.';

  const contents = `PEDIDO DO USUÁRIO:\n${query}\n\nARQUIVOS COLETADOS:\n${context || '(nenhum)'}\n\nCOMMITS RECENTES:\n${commits.join('\n') || '(nenhum)'}`;

  const config = {
    systemInstruction: system,
    responseMimeType: 'application/json',
    responseSchema: GEMINI_RESEARCH_SCHEMA,
    temperature: 0.2,
  };

  const response = await Promise.race([
    ai.models.generateContent({ model: 'gemini-4-hydrogen', contents, config }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT_RESEARCH')), 60_000),
    ),
  ]);

  const parsed =
    (response.text &&
      JSON.parse(
        response.text
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/```$/, '')
          .trim(),
      )) ||
    null;

  if (!parsed) {
    throw new Error('Resposta de pesquisa inválida do Gemini');
  }

  return {
    intent: String(parsed.intent ?? query).slice(0, 500),
    objective: String(parsed.objective ?? '').slice(0, 800),
    summary: String(parsed.summary ?? '').slice(0, 2_000),
    keyFindings: Array.isArray(parsed.keyFindings)
      ? parsed.keyFindings.slice(0, 10).map((item) => String(item).slice(0, 300))
      : [],
    recommendedApproach: String(parsed.recommendedApproach ?? '').slice(0, 2_000),
  };
}

/**──────────────────────────────────────────────────────────────────────
 * Coleta dados do projeto e produz um relatório de pesquisa para os agentes.
 * Fluxo: local primeiro → Gemini/local fallback → autonomy fallback.
 *======================================================================*/
export async function runResearch(input: { query: string }): Promise<ResearchReport> {
  const startedAt = Date.now();
  const query = input.query.trim();
  if (!query) {
    return {
      id: `res_${Date.now().toString(36)}`,
      query: '',
      createdAt: new Date().toISOString(),
      durationMs: 0,
      provider: 'local',
      sources: [],
      intent: '',
      objective: '',
      summary: 'Query vazia — nenhum research realizado.',
      keyFindings: [],
      recommendedApproach: 'Digite um objetivo de pesquisa claro.',
      durationMs: 0,
    };
  }

  // 1. Pesquisa local determinística (não precisa de internet/token)
  const scored = await searchLocalProject(query);
  const commits = await getRecentCommits(6).catch(() => []);

  // 2. Converte fontes para o formato do report
  const sources: ResearchSource[] = scored.map((item) => ({
    id: `src_${item.relative.replace(/[^a-z0-9]/gi, '_').slice(0, 60)}`,
    kind: 'local',
    title: item.relative.split('/').pop() ?? item.relative,
    locator: item.relative,
    excerpt: item.excerpt,
    relevance: item.score,
    collectedAt: new Date().toISOString(),
  }));

  // 3. Reasoning: tenta local primeiro, então Gemini, então fallback completo
  let reasoning;
  let provider: ResearchReport['provider'] = 'local';

  // Tenta reasoning local (sempre funciona)
  const localResult = localReasoning(query, scored);

  // Tenta Gemini se houver chave
  let geminiResult: Omit<ResearchReport, 'id' | 'query' | 'createdAt' | 'durationMs' | 'provider' | 'sources'> | null = null;
  try {
    geminiResult = await geminiReasoning(query, scored, commits);
    provider = 'gemini';
  } catch (geminiError) {
    // Gemini falha (sem chave ou timeout) — usa o local
    // console.warn('Gemini research falhou, usando local:', geminiError instanceof Error ? geminiError.message : String(geminiError));
  }

  // Usa Gemini se conseguiu, senão local
  if (geminiResult) {
    reasoning = geminiResult;
  } else {
    reasoning = localResult;
  }

  return {
    id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    query,
    createdAt: new Date(startedAt).toISOString(),
    durationMs: Date.now() - startedAt,
    provider,
    sources,
    ...reasoning,
  };
}

/**──────────────────────────────────────────────────────────────────────
 * Pesquisa avançada: pode receber arquivos opcionais e foco por agente.
 * Usado pelos agentes internamente quando abrem uma pasta.
 *======================================================================*/
export async function advancedResearch(
  query: string,
  files?: Array<{ path: string; content?: string }>,
  agent?: 'architect' | 'core' | 'shield' | 'forge',
): Promise<ResearchReport> {
  const scored = await searchLocalProject(query, files);
  const commits = await getRecentCommits(6).catch(() => []);

  const sources: ResearchSource[] = scored.map((item) => ({
    id: `src_${item.relative.replace(/[^a-z0-9]/gi, '_').slice(0, 60)}`,
    kind: 'local',
    title: item.relative.split('/').pop() ?? item.relative,
    locator: item.relative,
    excerpt: item.excerpt,
    relevance: item.score,
    collectedAt: new Date().toISOString(),
  }));

  // Se tiver arquivos específicos, dá mais peso; senão usa localReasoning
  let reasoning: Omit<ResearchReport, 'id' | 'query' | 'createdAt' | 'durationMs' | 'provider' | 'sources'>;

  if (files && files.length > 0) {
    // Tem arquivos focados — usa local reasoning com those files
    reasoning = localReasoning(query, scored);
  } else {
    // Sem arquivos específicos — tenta Gemini se houver key, senão local
    try {
      const geminiResult = await geminiReasoning(query, scored, commits);
      reasoning = geminiResult;
    } catch {
      reasoning = localReasoning(query, scored);
    }
  }

  return {
    id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    query,
    createdAt: new Date().toISOString(),
    durationMs: 0,
    provider: files ? 'local-focused' : 'local',
    sources,
    ...reasoning,
  };
}
