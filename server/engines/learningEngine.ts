import fsp from 'node:fs/promises';
import path from 'node:path';
import type { LearningInsight, LearningReport } from '../../src/types/agents';
import { PROJECT_ROOT, toPosixPath } from './paths';

const LEARNING_FILE = path.join(PROJECT_ROOT, '.deepworks', 'learning.json');
const MAX_INSIGHTS = 80;

/** Padrões de boas práticas reconhecidos em scripts de usuários. */
const SCRIPT_PATTERNS: Array<{
  id: string;
  category: LearningInsight['category'];
  test: RegExp;
  text: string;
}> = [
  {
    id: 'pure-functions',
    category: 'pattern',
    test: /export\s+(?:const|function)\s+\w+/,
    text: 'Prefira funções exportadas explicitamente e isoladas para facilitar testes e reuso.',
  },
  {
    id: 'explicit-types',
    category: 'convention',
    test: /interface\s+\w+|type\s+\w+\s*=/,
    text: 'Declare contratos com interface/type antes de implementar módulos.',
  },
  {
    id: 'fail-fast',
    category: 'pattern',
    test: /throw\s+new\s+(TypeError|RangeError|Error)/,
    text: 'Valide entradas no início e falhe rápido com erros tipados e mensagem clara.',
  },
  {
    id: 'readonly-inputs',
    category: 'convention',
    test: /readonly\s+|\bReadonly<|\bas const\b/,
    text: 'Use entrada imutável (readonly/as const) quando a função não deve alterar dados.',
  },
  {
    id: 'node-tests',
    category: 'convention',
    test: /node:test|node:assert\/strict/,
    text: 'Escreva testes com node:test e node:assert/strict, sem frameworks externos.',
  },
  {
    id: 'accessibility',
    category: 'pattern',
    test: /aria-|role=|<label|htmlFor=/,
    text: 'Inclua atributos de acessibilidade (aria, label, foco) em componentes de interface.',
  },
  {
    id: 'sanitization',
    category: 'pattern',
    test: /sanitize|normalizeText|escape|validate/i,
    text: 'Sanitize/normalize entradas externas antes de processar.',
  },
  {
    id: 'async-safety',
    category: 'pitfall',
    test: /try\s*\{[\s\S]*\}\s*catch/,
    text: 'Envolva operações assíncronas em try/catch com tratamento explícito de erro.',
  },
];

/** Dificuldades reais extraídas de erros de execuções e missões. */
const DIFFICULTY_PATTERNS: Array<{
  id: string;
  category: LearningInsight['category'];
  test: RegExp;
  text: string;
}> = [
  {
    id: 'fail-typecheck',
    category: 'pitfall',
    test: /typecheck|tsc|TS\d{4}/i,
    text: 'Erros de typecheck surgem de tipos implícitos: declare explicitamente e evite any.',
  },
  {
    id: 'fail-tests',
    category: 'pitfall',
    test: /testes falharam|assert|expected|fail/i,
    text: 'Testes frágeis vêm de premissas implícitas: cubra casos de borda e entrada vazia.',
  },
  {
    id: 'fail-path',
    category: 'pitfall',
    test: /caminho|permitido|bloqueado/i,
    text: 'Caminhos fora do allowlist são rejeitados: use somente src/, docs/ e public/.',
  },
  {
    id: 'fail-commit',
    category: 'fix',
    test: /git|commit|alterações não commitadas/i,
    text: 'Faça commit das alterações pendentes antes de gerar patches em arquivos existentes.',
  },
  {
    id: 'fail-dirty',
    category: 'fix',
    test: /dirty|modificado|untracked/i,
    text: 'Arquivos sujos bloqueiam auto-commit: mantenha a árvore limpa entre missões.',
  },
];

async function readInsights(): Promise<LearningInsight[]> {
  try {
    const raw = JSON.parse(await fsp.readFile(LEARNING_FILE, 'utf8')) as LearningInsight[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

async function writeInsights(insights: LearningInsight[]): Promise<void> {
  await fsp.mkdir(path.dirname(LEARNING_FILE), { recursive: true });
  await fsp.writeFile(LEARNING_FILE, `${JSON.stringify(insights.slice(-MAX_INSIGHTS), null, 2)}\n`, 'utf8');
}

function insightId(source: LearningInsight['source'], hint: string): string {
  return `ins_${source}_${hint.replace(/[^a-z0-9]/gi, '').slice(0, 32)}`;
}

function upsert(
  list: LearningInsight[],
  insight: Omit<LearningInsight, 'id' | 'occurrences' | 'confidence' | 'learnedAt' | 'lastSeenAt'>,
  idHint: string,
): void {
  const id = insightId(insight.source, idHint);
  const now = new Date().toISOString();
  const existing = list.find((item) => item.id === id);
  if (existing) {
    existing.occurrences += 1;
    existing.confidence = Math.min(1, existing.confidence + 0.12);
    existing.lastSeenAt = now;
  } else {
    list.push({
      ...insight,
      id,
      occurrences: 1,
      confidence: 0.5,
      learnedAt: now,
      lastSeenAt: now,
    });
  }
}

/** Aprende com scripts fornecidos pelo usuário ou presentes no workspace. */
export async function learnFromScripts(files?: Array<{ path: string; content: string }>): Promise<number> {
  const samples: Array<{ path: string; content: string }> = [];

  if (files && files.length > 0) {
    for (const file of files.slice(0, 40)) {
      if (typeof file.path === 'string' && typeof file.content === 'string') {
        samples.push({ path: file.path, content: file.content.slice(0, 20_000) });
      }
    }
  } else {
    const walk = async (directory: string, depth: number): Promise<void> => {
      if (depth > 5 || samples.length >= 40) return;
      let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }> = [];
      try {
        entries = await fsp.readdir(directory, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (
          ['node_modules', '.git', 'dist', '.deepworks', 'coverage'].includes(entry.name) ||
          entry.name.startsWith('.')
        ) continue;
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          await walk(full, depth + 1);
        } else if (entry.isFile() && /\.(ts|tsx|js|mjs|css)$/.test(entry.name)) {
          try {
            const content = await fsp.readFile(full, 'utf8');
            samples.push({ path: toPosixPath(path.relative(PROJECT_ROOT, full)), content: content.slice(0, 20_000) });
          } catch {
            // skip unreadable files
          }
        }
        if (samples.length >= 40) return;
      }
    };
    await walk(path.join(PROJECT_ROOT, 'src'), 0);
  }

  const insights = await readInsights();
  for (const file of samples) {
    for (const pattern of SCRIPT_PATTERNS) {
      if (pattern.test.test(file.content)) {
        upsert(
          insights,
          {
            category: pattern.category,
            source: 'script',
            text: `${pattern.text} (aprendido de ${file.path})`,
          },
          `${pattern.id}_${file.path.replace(/[^a-z0-9]/gi, '').slice(0, 20)}`,
        );
      }
    }
  }
  await writeInsights(insights);
  return samples.length;
}

/** Aprende com dificuldades reais (erros) de execuções, missões e logs. */
export async function learnFromDifficulties(errors: string[]): Promise<number> {
  const insights = await readInsights();
  let analyzed = 0;
  for (const error of errors.slice(0, 60)) {
    if (typeof error !== 'string' || error.trim().length === 0) continue;
    analyzed += 1;
    for (const pattern of DIFFICULTY_PATTERNS) {
      if (pattern.test.test(error)) {
        upsert(
          insights,
          {
            category: pattern.category,
            source: 'difficulty',
            text: pattern.text,
          },
          pattern.id,
        );
      }
    }
  }
  await writeInsights(insights);
  return analyzed;
}

/** Coleta erros de execuções e missões do DeepWorks/Agents. */
export async function collectDifficulties(): Promise<string[]> {
  const errors: string[] = [];
  const missions = await fsp
    .readFile(path.join(PROJECT_ROOT, '.deepworks', 'agent-missions.json'), 'utf8')
    .then((raw) => JSON.parse(raw) as Array<{ error?: string }>)
    .catch(() => []);
  for (const item of missions) {
    if (item.error) errors.push(item.error);
  }
  try {
    const runDir = path.join(PROJECT_ROOT, '.deepworks', 'runs');
    const names = await fsp.readdir(runDir);
    for (const name of names.filter((item) => item.endsWith('.json')).slice(-20)) {
      const run = JSON.parse(await fsp.readFile(path.join(runDir, name), 'utf8')) as { error?: string };
      if (run.error) errors.push(run.error);
    }
  } catch {
    // no runs yet
  }
  return errors;
}

/** Executa um ciclo completo de aprendizado e devolve o relatório. */
export async function runLearningCycle(
  files?: Array<{ path: string; content: string }>,
): Promise<LearningReport> {
  const startedAt = Date.now();
  const scriptsAnalyzed = await learnFromScripts(files);
  const errors = await collectDifficulties();
  const difficultiesAnalyzed = await learnFromDifficulties(errors);
  const insights = await readInsights();

  return {
    id: `learn_${Date.now().toString(36)}`,
    scriptsAnalyzed,
    difficultiesAnalyzed,
    insights,
    summary: `Analisou ${scriptsAnalyzed} script(s) e ${difficultiesAnalyzed} dificuldade(s). ${insights.length} lição(ões) retidas.`,
    createdAt: new Date(startedAt).toISOString(),
    durationMs: Date.now() - startedAt,
  };
}

/** Retorna o contexto de aprendizado para injetar nos prompts dos agentes. */
export async function getLearningContext(maxInsights = 12): Promise<string> {
  const insights = await readInsights();
  const top = [...insights]
    .sort((a, b) => b.confidence - a.confidence || b.occurrences - a.occurrences)
    .slice(0, maxInsights);
  if (top.length === 0) return '';
  return [
    'MEMÓRIA DE APRENDIZADO (lições retidas de scripts dos usuários e dificuldades do projeto):',
    ...top.map((item) => `- [${item.category}/${item.source}] ${item.text} (confiança ${item.confidence.toFixed(2)})`),
  ].join('\n');
}

export async function listInsights(limit = 80): Promise<LearningInsight[]> {
  const insights = await readInsights();
  return insights
    .sort((a, b) => b.confidence - a.confidence || b.occurrences - a.occurrences)
    .slice(0, Math.max(1, Math.min(200, limit)));
}
