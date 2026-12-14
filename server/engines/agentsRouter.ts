import { Router } from 'express';
import type { AgentMissionInput } from '../../src/types/agents';
import { PUBLIC_AGENTS, findAgent, agentSummary } from './agentCatalog';
import {
  agentsApiStatus,
  getMission,
  listMissions,
  listResearch,
  resolveAgent,
  submitMission,
  triggerMissionWorker,
} from './agentsService';
import { runResearch } from './researchEngine';
import { appendLog } from './store';
import { issueCommand, listOperations, getOperation, outonoStatus } from './outonoCommander';
import { runLearningCycle, listInsights } from './learningEngine';

const router = Router();

function errorResponse(res: import('express').Response, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  res.status(500).json({ ok: false, error: 'AGENTS_ERROR', message });
}

/** Descoberta: quem são os agentes e como usá-los. */
router.get('/', (_req, res) => {
  res.json({
    ok: true,
    brand: 'DRAGÃO AZUL - BLUE',
    tagline: 'Quatro agentes profundos que resolvem problemas de software de ponta a ponta.',
    agents: PUBLIC_AGENTS,
    summary: agentSummary(),
    endpoints: {
      status: 'GET /api/agents/status',
      catalog: 'GET /api/agents/catalog',
      agent: 'GET /api/agents/:id',
      mission: 'POST /api/agents/mission',
      missions: 'GET /api/agents/missions',
      missionById: 'GET /api/agents/missions/:id',
      research: 'POST /api/agents/research',
      researchList: 'GET /api/agents/research',
      ask: 'POST /api/agents/:id/ask',
    },
    quickStart: {
      mission: 'POST /api/agents/mission  { "goal": "...", "mode": "auto" }',
      research: 'POST /api/agents/research { "query": "..." }',
      ask: 'POST /api/agents/core/ask    { "goal": "...", "mode": "build" }',
    },
  });
});

router.get('/status', async (_req, res) => {
  try {
    res.json({ ok: true, status: await agentsApiStatus() });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/catalog', (_req, res) => {
  res.json({ ok: true, count: PUBLIC_AGENTS.length, agents: PUBLIC_AGENTS });
});

/** Conhecimento profundo consolidado dos 4 agentes. */
router.get('/knowledge', (_req, res) => {
  res.json({
    ok: true,
    title: 'Engenharia Profunda dos 4 Agentes DRAGÃO AZUL',
    agents: PUBLIC_AGENTS.map((agent) => ({
      id: agent.id,
      name: agent.name,
      title: agent.title,
      mindset: agent.mindset,
      specialties: agent.specialties,
      capabilities: agent.capabilities,
    })),
    principles: [
      'Causa raiz antes de qualquer edição',
      'Menor mudança correta e preservação do comportamento existente',
      'Funções puras, nomes explícitos, fail-fast',
      'Sem código morto, TODOs ou supressões de tipo',
      'Testes comportamentais com node:test',
      'Interface semântica, acessível, responsiva e bonita',
      'Segurança por padrão, sem segredos no código',
      'Commit limpo somente após typecheck e testes verdes',
    ],
  });
});

router.get('/research', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(60, Number(req.query.limit) || 20));
    res.json({ ok: true, reports: await listResearch(limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** Motor de pesquisa: recolhe dados do projeto e produz inteligência para os agentes. */
router.post('/research', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { query?: string; files?: Array<{ path: string; content?: string }> };
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (query.length < 3) {
      res.status(400).json({ ok: false, error: 'INVALID_QUERY', message: 'Informe uma busca com pelo menos 3 caracteres.' });
      return;
    }
    const report = await runResearch({ query, files: body.files });
    await appendLog(`AGENTS pesquisa: "${query.slice(0, 120)}" (${report.sources.length} fontes, ${report.provider}).`);
    res.status(201).json({ ok: true, report });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/missions', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));
    res.json({ ok: true, missions: await listMissions(limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/missions/:id', async (req, res) => {
  try {
    const mission = await getMission(req.params.id);
    if (!mission) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Missão não encontrada.' });
      return;
    }
    res.json({ ok: true, mission });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** Submete uma missão autônoma aos 4 agentes. */
router.post('/mission', async (req, res) => {
  try {
    const body = (req.body ?? {}) as AgentMissionInput;
    const mode = ['auto', 'plan', 'build', 'fix', 'research'].includes(body.mode ?? 'auto')
      ? (body.mode ?? 'auto')
      : 'auto';
    const mission = await submitMission({
      goal: String(body.goal ?? ''),
      mode,
      requestedBy: body.requestedBy === 'ui' ? 'ui' : 'api',
    });
    triggerMissionWorker();
    res.status(201).json({
      ok: true,
      mission,
      message: 'Missão aceita. Os 4 agentes estão pesquisando e trabalhando nela.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
});

/* -------------------- OUTONO — líder e comandante -------------------- */

router.get('/outono', async (_req, res) => {
  try {
    res.json({
      ok: true,
      profile: findAgent('outono'),
      status: await outonoStatus(),
      endpoints: {
        command: 'POST /api/agents/outono/command',
        operations: 'GET /api/agents/outono/operations',
        operation: 'GET /api/agents/outono/operations/:id',
      },
    });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/outono/status', async (_req, res) => {
  try {
    res.json({ ok: true, status: await outonoStatus() });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/outono/operations', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 30));
    res.json({ ok: true, operations: await listOperations(limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

router.get('/outono/operations/:id', async (req, res) => {
  try {
    const operation = await getOperation(req.params.id);
    if (!operation) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND', message: 'Operação não encontrada.' });
      return;
    }
    res.json({ ok: true, operation });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** OUTONO recebe um comando de alto nível e comanda a equipe. */
router.post('/outono/command', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { command?: string };
    const command = String(body.command ?? '').trim();
    if (command.length < 3) {
      res.status(400).json({ ok: false, error: 'INVALID_COMMAND', message: 'Informe um comando com pelo menos 3 caracteres.' });
      return;
    }
    const operation = await issueCommand(command);
    res.status(201).json({
      ok: true,
      operation,
      message: 'OUTONO assumiu o comando e está coordenando a equipe.',
    });
  } catch (error) {
    errorResponse(res, error);
  }
});

/* -------------------- Auto-aprendizado -------------------- */

router.get('/learning', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 80));
    res.json({ ok: true, insights: await listInsights(limit) });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** Ensina os agentes com scripts dos usuários e dificuldades do projeto. */
router.post('/learning', async (req, res) => {
  try {
    const body = (req.body ?? {}) as { files?: Array<{ path: string; content: string }> };
    const report = await runLearningCycle(body.files);
    await appendLog(`AGENTS aprendizado: ${report.summary}`);
    res.status(201).json({ ok: true, report });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** Pergunta direta a um agente específico (cria missão focada nele). */
router.post('/:id/ask', async (req, res) => {
  try {
    const agent = resolveAgent(req.params.id);
    if (!agent) {
      res.status(404).json({ ok: false, error: 'AGENT_NOT_FOUND', message: 'Agente não encontrado.' });
      return;
    }
    const body = (req.body ?? {}) as { goal?: string };
    const goal = String(body.goal ?? '').trim();
    if (goal.length < 10) {
      res.status(400).json({ ok: false, error: 'INVALID_GOAL', message: 'Descreva o problema em pelo menos 10 caracteres.' });
      return;
    }
    const mission = await submitMission({
      goal: `[${agent.name}] ${goal}`.slice(0, 4_000),
      mode: agent.defaultMode,
      requestedBy: 'api',
    });
    triggerMissionWorker();
    res.status(201).json({ ok: true, agent, mission });
  } catch (error) {
    errorResponse(res, error);
  }
});

/** Perfil individual de um agente (rota específica antes do genérico). */
router.get('/:id/profile', (req, res) => {
  const agent = findAgent(req.params.id);
  if (!agent) {
    res.status(404).json({ ok: false, error: 'AGENT_NOT_FOUND', message: 'Agente não encontrado.' });
    return;
  }
  res.json({ ok: true, agent });
});

router.get('/:id', (req, res) => {
  const agent = findAgent(req.params.id);
  if (!agent) {
    res.status(404).json({ ok: false, error: 'AGENT_NOT_FOUND', message: 'Agente não encontrado.' });
    return;
  }
  res.json({ ok: true, agent });
});

export default router;
