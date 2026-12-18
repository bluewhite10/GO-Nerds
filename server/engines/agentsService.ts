/*========================================================================
 * Serviço de Agentes do DRAGÃO AZUL - BLUE
 *======================================================================
 * Executa missões usando o modelo de autonomia: cada agente é dono de si.
 * O OUTONO fornece o núcleo de pesquisa e ferramentas, mas os agentes
 * pensam, decidem e executam independentemente.
 * O Gemini é apenas uma ferramenta opcional de amplificação — nunca a identidade.
 *====================================================================*/

import path from 'node:path';
import type {
  AgentId,
  AgentMission,
  AgentMissionInput,
  AgentMissionStep,
  MissionStatus,
} from '../../src/types/agents';
import { AGENT_IDS, AGENT_CORES, OUTONO_CORE, getAgentCore, getAgentAutonomyPrompt, performAgentResearch, scanFolderForAgent, verifyAgentCanUseWhitecode, checkAllAgentsAutonomy } from './agentAutonomy';
import { PUBLIC_AGENTS } from './agentCatalog';
import { runResearch, advancedResearch } from './researchEngine';
import { appendLog, createTask, getRun, listTasks, saveConfig, listRuns } from './store';
import { runTaskById } from './orchestrator';
import { DAEMON_SCRIPT, NODE_EXE, PROJECT_ROOT, TSX_CLI } from './paths';
import { spawn } from 'node:child_process';
import fsp from 'node:fs/promises';

const MISSIONS_FILE = path.join(PROJECT_ROOT, '.deepworks', 'agent-missions.json');
const RESEARCH_FILE = path.join(PROJECT_ROOT, '.deepworks', 'agent-research.json');

const MISSIONS_SEQUENCE: AgentId[] = ['architect', 'core', 'shield', 'forge'];

// Status por agente na pipeline padrão
const STATUS_BY_AGENT: Record<AgentId, MissionStatus> = {
  architect: 'planning',
  core: 'building',
  shield: 'reviewing',
  forge: 'delivered',
};

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fsp.readFile(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

// ======================================================================
// Listagem e consulta de missões
// ======================================================================

export async function listMissions(limit = 30): Promise<AgentMission[]> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  return missions.slice(-limit).reverse();
}

export async function getMission(id: string): Promise<AgentMission | null> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  return missions.find((mission) => mission.id === id) ?? null;
}

export async function saveMission(mission: AgentMission): Promise<void> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  const index = missions.findIndex((item) => item.id === mission.id);
  if (index >= 0) missions[index] = mission;
  else missions.push(mission);
  await writeJson(MISSIONS_FILE, missions.slice(-100));
}

// ======================================================================
// Pesquisa autônoma do agente (local primeiro, depois OUTONO)
// ======================================================================

/** Pesquisa o que o agente precisa sabendo quem ele é. */
export async function autonomousResearch(agent: AgentId, goal: string): Promise<{
  intent: string;
  objective: string;
  summary: string;
  keyFindings: string[];
  recommendedApproach: string;
}> {
  // Primeiro: research local baseado no conhecimento do agente
  const researchResult = await performAgentResearch(agent, goal);

  // Segundo: se precisar de mais profundidade, usa o OUTONO research engine
  // (que pode usar Gemini se houver key, senão local)
  try {
    const advanced = await advancedResearch(goal, undefined, agent);
    // Mescla: usa o local como base, enriquece com o advanced se houver mais info
    researchResult.keyFindings = [
      ...researchResult.keyFindings,
      ...(advanced.keyFindings.slice(0, 3)),
    ];
    researchResult.recommendedApproach =
      researchResult.recommendedApproach +
      '\n\n' +
      '(Pesquisa adicional via OUTONO research engine)';
  } catch (e) {
    // Ignora erros no advanced — o local já é suficiente
  }

  return researchResult;
}

/** Executa uma missão completa usando o modelo de autonomia. */
async function executeMission(mission: AgentMission, input: AgentMissionInput): Promise<void> {
  try {
    const agent = mission.steps[0].agent;

    // 1. O agente pesquisa AUTONOMamente (local primeiro)
    mission.status = 'researching';
    mission.steps[0].status = 'running';
    mission.steps[0].summary = ` ${PUBLIC_AGENTS.find((a) => a.id === agent)?.name} pesquisando autonomamente…`;
    mission.steps[0].startedAt = new Date().toISOString();
    await saveMission(mission);

    // Research autônomo do agente (não depende de internet/token obrigatoriamente)
    const research = await autonomousResearch(agent, input.goal);

    // Salva o report de research
    const report: ResearchReport = {
      id: `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      query: input.goal,
      createdAt: new Date().toISOString(),
      durationMs: 0,
      provider: 'autonomous-local', // sempre local-first
      sources: [],
      intent: research.intent,
      objective: research.objective,
      summary: research.summary,
      keyFindings: research.keyFindings,
      recommendedApproach: research.recommendedApproach,
      durationMs: 0,
    };

    await saveResearch(report as unknown as Record<string, unknown>);
    mission.researchId = report.id;
    mission.steps[0].status = 'done';
    mission.steps[0].summary = `Pesquisa concluída para ${PUBLIC_AGENTS.find((a) => a.id === agent)?.name}: ${research.intent}`;
    mission.steps[0].finishedAt = new Date().toISOString();
    await saveMission(mission);
    await appendLog(`AGENTS missão ${mission.id}: research autônoma concluída (${research.keyFindings.length} descobertas).`);

    // 2. Enriquece o prompt com a identidade e autonomia do agente
    const agentCore = getAgentCore(agent)!;
    const autonomyPrompt = getAgentAutonomyPrompt(agent);

    const enrichedPrompt = [
      autonomyPrompt,
      '',
      'OBJETIVO DO USUÁRIO:',
      input.goal,
      '',
      'INTELIGÊNCIA DE PESQUISA (autônoma, local-first):',
      `Intenção: ${research.intent}`,
      `Objetivo: ${research.objective}`,
      `Resumo: ${research.summary}`,
      `Descobertas: ${research.keyFindings.join(' | ')}`,
      `Abordagem recomendada: ${research.recommendedApproach}`,
    ].join('\n');

    const kind =
      input.mode === 'research' || input.mode === 'plan'
        ? 'docs'
        : input.mode === 'fix'
          ? 'module'
          : 'auto';

    const task = await createTask({
      title: `[Agents-Autonomy] ${input.goal.slice(0, 110)}`,
      prompt: enrichedPrompt.slice(0, 8_000),
      kind,
      source: 'user',
      priority: 20,
    });
    mission.runId = task.id;

    // 3. Executa o pipeline (os 4 agentes reais usando seus próprios conhecimentos)
    mission.status = 'planning';
    mission.steps[1].status = 'running';
    mission.steps[1].startedAt = new Date().toISOString();
    mission.steps[1].summary = ` ${PUBLIC_AGENTS.find((a) => a.id === agent)?.name} gerando código com base na sua autonomia…`;
    await saveMission(mission);

    const result = await runTaskById(task.id);

    // 4. Mapeia o resultado do pipeline para os passos dos agentes
    const now = new Date().toISOString();
    for (const step of mission.steps) {
      if (step.status === 'running') {
        step.status = result.processed && (result.runStatus === 'committed' || result.runStatus === 'passed')
          ? 'done'
          : 'failed';
        step.finishedAt = now;
      }
    }

    const run = mission.runId ? await getRun(mission.runId).catch(() => null) : null;
    if (result.processed && result.runId) {
      const realRun = await getRun(result.runId).catch(() => null);
      if (realRun) {
        for (const phase of realRun.phases) {
          const step = mission.steps.find((item) => item.agent === phase.engine);
          if (!step) continue;
          step.status =
            phase.status === 'passed'
              ? 'done'
              : phase.status === 'failed'
                ? 'failed'
                : phase.status === 'running'
                  ? 'running'
                  : step.status;
          step.summary = phase.summary;
          step.startedAt = phase.startedAt ?? step.startedAt;
          step.finishedAt = phase.finishedAt ?? step.finishedAt;
        }
      }
    }

    const success = result.processed && (result.runStatus === 'committed' || result.runStatus === 'passed');
    mission.status = success ? 'delivered' : 'failed';
    mission.result = success
      ? `Missão entregue. ${run?.commitMessage ?? result.message}`
      : result.message ?? 'A missão não pôde ser concluída.';
    mission.error = success ? null : result.message ?? null;
    mission.updatedAt = now;
    await saveMission(mission);
    await appendLog(`AGENTS missão ${mission.id}: ${success ? 'entregue' : 'falhou'} — ${mission.result.slice(0, 250)}`);
  } catch (error) {
    mission.status = 'failed';
    mission.error = error instanceof Error ? error.message : String(error);
    mission.updatedAt = new Date().toISOString();
    for (const step of mission.steps) {
      if (step.status === 'running') step.status = 'failed';
    }
    await saveMission(mission);
    await appendLog(`AGENTS missão ${mission.id}: erro — ${mission.error?.slice(0, 250)}`);
  }
}

/** Cria uma missão e a processa em segundo plano, respondendo de imediato ao chamador. */
export async function submitMission(input: AgentMissionInput): Promise<AgentMission> {
  const goal = input.goal.trim().slice(0, 4_000);
  if (goal.length < 10) throw new Error('A missão precisa de pelo menos 10 caracteres.');

  const mission: AgentMission = {
    id: newId('mis'),
    goal,
    mode: input.mode ?? 'auto',
    requestedBy: input.requestedBy ?? 'api',
    status: 'queued',
    steps: initialSteps(),
    researchId: null,
    runId: null,
    result: '',
    error: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveMission(mission);

  void executeMission(mission, input).catch((error) => {
    void appendLog(`AGENTS erro não tratado na missão ${mission.id}: ${String(error).slice(0, 300)}`);
  });

  return mission;
}

/** Constitui os agentes como "conhecidos": status público da API. */
export async function agentsApiStatus() {
  const missions = await listMissions(200);
  const autonomyCheck = checkAllAgentsAutonomy();

  return {
    ok: true,
    version: '2.0.0', // versão atualizada para o novo modelo
    brand: 'DRAGÃO AZUL - BLUE',
    agentsOnline: PUBLIC_AGENTS.length,
    researchEngine: 'autonomous-local' as const, // research local-first
    missionsTotal: missions.length,
    missionsActive: missions.filter((mission) =>
      ['queued', 'researching', 'planning', 'building', 'reviewing'].includes(mission.status),
    ).length,
    autonomous: true,
    agentAutonomy: autonomyCheck, // detalhe de cada agente
    generatedAt: new Date().toISOString(),
  };
}

/** Ativa o worker de missão em segundo plano. */
export function triggerMissionWorker(): Promise<void> {
  try {
    const child = spawn(NODE_EXE, [TSX_CLI, DAEMON_SCRIPT, '--once'], {
      cwd: PROJECT_ROOT,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: process.env,
    });
    child.unref();
    return Promise.resolve();
  } catch {
    return Promise.resolve(); // the standing daemon will pick it up
  }
}

/** Resolve um agente pelo ID. */
export function resolveAgent(id: string) {
  return findAgent(id);
}

/** Retorna o prompt de autonomia para injetar no system prompt do agente. */
export function getAgentPrompt(agentId: AgentId): string {
  return getAgentAutonomyPrompt(agentId);
}

/** Retorna o prompt do OUTONO para coordenação. */
export function getOutonoCommandPrompt(): string {
  return buildOutonoPrompt();
}

/** Verifica o status de autonomia de todos os agentes. */
export function getAutonomyOverview() {
  return checkAllAgentsAutonomy();
}

/** Escaneia pasta aberta para o agente especificado. */
export async function openFolderForAgent(agent: AgentId, folderPath?: string) {
  const scanned = await scanFolderForAgent(agent, folderPath);
  return {
    agent,
    scannedCount: scanned.length,
    files: scanned.map((s) => s.relative),
    message: scanned.length > 0
      ? `Encontrados ${scanned.length} arquivos relevantes na pasta.`
      : 'Nenhum arquivo encontrado na pasta aberta. Use a pesquisa local para conhecer o projeto.',
  };
}

// Helper: initialSteps duplicado (mover para agentAutonomy se necessário)
function initialSteps(): AgentMissionStep[] {
  return MISSIONS_SEQUENCE.map((agent) => ({
    agent,
    status: 'pending',
    summary: 'Aguardando.',
    startedAt: null,
    finishedAt: null,
  }));
}