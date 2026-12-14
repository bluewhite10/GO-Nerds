import path from 'node:path';
import type {
  AgentId,
  AgentMission,
  AgentMissionInput,
  AgentMissionStep,
  MissionStatus,
} from '../../src/types/agents';
import { runResearch } from './researchEngine';
import { appendLog, createTask, getRun, listTasks, saveConfig, listRuns } from './store';
import { runTaskById } from './orchestrator';
import { PUBLIC_AGENTS, findAgent } from './agentCatalog';
import { DAEMON_SCRIPT, NODE_EXE, PROJECT_ROOT, TSX_CLI } from './paths';
import { spawn } from 'node:child_process';
import fsp from 'node:fs/promises';

const MISSIONS_FILE = path.join(PROJECT_ROOT, '.deepworks', 'agent-missions.json');
const RESEARCH_FILE = path.join(PROJECT_ROOT, '.deepworks', 'agent-research.json');

const AGENT_SEQUENCE: AgentId[] = ['architect', 'core', 'shield', 'forge'];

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

export async function listMissions(limit = 30): Promise<AgentMission[]> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  return missions.slice(-limit).reverse();
}

export async function getMission(id: string): Promise<AgentMission | null> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  return missions.find((mission) => mission.id === id) ?? null;
}

async function saveMission(mission: AgentMission): Promise<void> {
  const missions = await readJson<AgentMission[]>(MISSIONS_FILE, []);
  const index = missions.findIndex((item) => item.id === mission.id);
  if (index >= 0) missions[index] = mission;
  else missions.push(mission);
  await writeJson(MISSIONS_FILE, missions.slice(-100));
}

export async function listResearch(limit = 20) {
  const reports = await readJson<Array<Record<string, unknown>>>(RESEARCH_FILE, []);
  return reports.slice(-limit).reverse();
}

async function saveResearch(report: Record<string, unknown>): Promise<void> {
  const reports = await readJson<Array<Record<string, unknown>>>(RESEARCH_FILE, []);
  reports.push(report);
  await writeJson(RESEARCH_FILE, reports.slice(-60));
}

function initialSteps(): AgentMissionStep[] {
  return AGENT_SEQUENCE.map((agent) => ({
    agent,
    status: 'pending',
    summary: 'Aguardando.',
    startedAt: null,
    finishedAt: null,
  }));
}

/** Executa uma missão completa: pesquisa → arquitetura → código → auditoria → entrega. */
async function executeMission(mission: AgentMission, input: AgentMissionInput): Promise<void> {
  try {
    // 1. Research engine recolhe dados antes de qualquer decisão
    mission.status = 'researching';
    mission.steps[0].status = 'running';
    mission.steps[0].summary = 'Blue Architect coletando contexto e pesquisando…';
    mission.steps[0].startedAt = new Date().toISOString();
    await saveMission(mission);

    const report = await runResearch({ query: input.goal });
    await saveResearch(report as unknown as Record<string, unknown>);
    mission.researchId = report.id;
    mission.steps[0].status = 'done';
    mission.steps[0].summary = `Pesquisa concluída (${report.sources.length} fontes, ${report.provider}). ${report.intent}`;
    mission.steps[0].finishedAt = new Date().toISOString();
    await saveMission(mission);
    await appendLog(`AGENTS missão ${mission.id}: pesquisa ${report.id} (${report.sources.length} fontes).`);

    // 2. Enfileira a entrega no pipeline DeepWorks já existente
    const enrichedPrompt = [
      input.goal,
      '',
      'INTELIGÊNCIA DO MOTOR DE PESQUISA:',
      `Intenção: ${report.intent}`,
      `Objetivo: ${report.objective}`,
      `Descobertas: ${report.keyFindings.join(' | ')}`,
      `Abordagem recomendada: ${report.recommendedApproach}`,
    ].join('\n');

    const kind =
      input.mode === 'research' || input.mode === 'plan'
        ? 'docs'
        : input.mode === 'fix'
          ? 'module'
          : 'auto';

    const task = await createTask({
      title: `[Agents] ${input.goal.slice(0, 110)}`,
      prompt: enrichedPrompt.slice(0, 8_000),
      kind,
      source: 'user',
      priority: 20,
    });
    mission.runId = task.id;

    // 3. Executa o pipeline (4 agentes reais: architect, core, shield, forge)
    mission.status = 'planning';
    mission.steps[1].status = 'running';
    mission.steps[1].startedAt = new Date().toISOString();
    mission.steps[1].summary = 'Blue Core gerando código com base na pesquisa…';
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
  return {
    ok: true,
    version: '1.0.0',
    brand: 'DRAGÃO AZUL - BLUE',
    agentsOnline: PUBLIC_AGENTS.length,
    researchEngine: 'hybrid' as const,
    missionsTotal: missions.length,
    missionsActive: missions.filter((mission) =>
      ['queued', 'researching', 'planning', 'building', 'reviewing'].includes(mission.status),
    ).length,
    autonomous: true,
    generatedAt: new Date().toISOString(),
  };
}

export async function triggerMissionWorker(): Promise<void> {
  try {
    const child = spawn(NODE_EXE, [TSX_CLI, DAEMON_SCRIPT, '--once'], {
      cwd: PROJECT_ROOT,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: process.env,
    });
    child.unref();
  } catch {
    // the standing daemon will pick it up
  }
}

export function resolveAgent(id: string) {
  return findAgent(id);
}
