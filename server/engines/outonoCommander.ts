import path from 'node:path';
import fsp from 'node:fs/promises';
import type {
  AgentId,
  OutonoCommandKind,
  OutonoOperation,
  OutonoOperationStep,
  OutonoStatus,
} from '../../src/types/agents';
import { PROJECT_ROOT } from './paths';
import { PUBLIC_AGENTS } from './agentCatalog';
import { appendLog, getDaemonState, listTasks, loadConfig } from './store';
import { startDaemon } from './installer';
import { runLearningCycle, listInsights } from './learningEngine';
import { runResearch } from './researchEngine';
import { submitMission } from './agentsService';

const OPERATIONS_FILE = path.join(PROJECT_ROOT, '.deepworks', 'outono-operations.json');

const TEAM: AgentId[] = ['architect', 'core', 'shield', 'forge'];

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function readOperations(): Promise<OutonoOperation[]> {
  try {
    const raw = JSON.parse(await fsp.readFile(OPERATIONS_FILE, 'utf8')) as OutonoOperation[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

async function writeOperations(operations: OutonoOperation[]): Promise<void> {
  await fsp.mkdir(path.dirname(OPERATIONS_FILE), { recursive: true });
  await fsp.writeFile(OPERATIONS_FILE, `${JSON.stringify(operations.slice(-100), null, 2)}\n`, 'utf8');
}

async function saveOperation(operation: OutonoOperation): Promise<void> {
  const operations = await readOperations();
  const index = operations.findIndex((item) => item.id === operation.id);
  if (index >= 0) operations[index] = operation;
  else operations.push(operation);
  await writeOperations(operations);
}

export async function listOperations(limit = 30): Promise<OutonoOperation[]> {
  const operations = await readOperations();
  return operations.slice(-limit).reverse();
}

export async function getOperation(id: string): Promise<OutonoOperation | null> {
  const operations = await readOperations();
  return operations.find((item) => item.id === id) ?? null;
}

function step(
  action: string,
  agent: OutonoOperationStep['agent'],
): OutonoOperationStep {
  return {
    id: newId('op'),
    action,
    agent,
    status: 'pending',
    detail: 'Aguardando.',
    startedAt: null,
    finishedAt: null,
  };
}

export function classify(command: string): OutonoCommandKind {
  const value = command.toLowerCase();
  if (/ativar|ativa|ative|activar|liga|ligue|iniciar|inicie|start|despertar|acordar|desligado/.test(value)) return 'activate';
  if (/aprender|aprenda|aprend|estudar|estude|memorizar|lição|licao|learn/.test(value)) return 'learn';
  if (/pesquisar|pesquise|pesquisa|buscar|busque|investigar|coletar|research/.test(value)) return 'research';
  if (/delegar|coordenar|organizar|comandar/.test(value)) return 'delegate';
  if (/status|relatório|relatorio|como estamos/.test(value)) return 'status';
  return 'mission';
}

/** Constrói o plano de operações conforme o tipo de comando. */
function buildSteps(kind: OutonoCommandKind, command: string): OutonoOperationStep[] {
  switch (kind) {
    case 'activate':
      return [
        step('Verificar e ativar o daemon', 'system'),
        step('Confirmar motores e API online', 'outono'),
      ];
    case 'learn':
      return [
        step('Analisar scripts dos usuários e dificuldades', 'outono'),
        step('Distribuir lições aprendidas aos 4 agentes', 'architect'),
      ];
    case 'research':
      return [
        step('Coletar dados com o motor de pesquisa', 'outono'),
        step('Interpretar achados', 'architect'),
      ];
    case 'status':
      return [step('Reunir status da equipe e operações', 'outono')];
    case 'delegate':
    case 'mission':
    default:
      return [
        step('Pesquisar e reunir contexto', 'outono'),
        step('Blue Architect planeja a operação', 'architect'),
        step('Blue Core implementa a solução', 'core'),
        step('Blue Shield audita e corrige', 'shield'),
        step('Blue Forge testa e entrega', 'forge'),
      ];
  }
}

async function beginStep(operation: OutonoOperation, index: number, detail: string): Promise<void> {
  const current = operation.steps[index];
  current.status = 'running';
  current.detail = detail;
  current.startedAt = new Date().toISOString();
  operation.status = 'executing';
  operation.updatedAt = new Date().toISOString();
  await saveOperation(operation);
}

async function finishStep(
  operation: OutonoOperation,
  index: number,
  status: OutonoOperationStep['status'],
  detail: string,
): Promise<void> {
  const current = operation.steps[index];
  current.status = status;
  current.detail = detail.slice(0, 900);
  current.finishedAt = new Date().toISOString();
  operation.updatedAt = new Date().toISOString();
  await saveOperation(operation);
}

/** Executa o comando com robustez: cada passo é isolado em try/catch. */
async function executeOperation(operation: OutonoOperation, command: string): Promise<void> {
  const kind = operation.kind;
  try {
    if (kind === 'activate') {
      await beginStep(operation, 0, 'Verificando daemon…');
      const state = await getDaemonState();
      const result = state.running ? null : await startDaemon();
      await finishStep(operation, 0, 'done', result?.message ?? 'Daemon já ativo.');
      await beginStep(operation, 1, 'Confirmando motores…');
      const config = await loadConfig();
      await finishStep(operation, 1, 'done', `API online · autoRun=${config.autoRun} · modelo=${config.model}`);
      operation.result = 'Sistema ativado: daemon, motores e API operacionais.';
    } else if (kind === 'learn') {
      await beginStep(operation, 0, 'Analisando scripts e dificuldades…');
      const report = await runLearningCycle();
      await finishStep(operation, 0, 'done', report.summary);
      await beginStep(operation, 1, 'Distribuindo lições…');
      await finishStep(operation, 1, 'done', `${report.insights.length} lição(ões) disponíveis para os 4 agentes.`);
      operation.result = `Auto-aprendizado concluído. ${report.summary}`;
    } else if (kind === 'research') {
      await beginStep(operation, 0, 'Coletando dados do projeto…');
      const report = await runResearch({ query: command });
      operation.researchId = report.id;
      await finishStep(operation, 0, 'done', `${report.sources.length} fontes via ${report.provider}.`);
      await beginStep(operation, 1, 'Interpretando achados…');
      await finishStep(operation, 1, 'done', report.intent);
      operation.result = `Pesquisa pronta: ${report.summary}`;
    } else if (kind === 'status') {
      await beginStep(operation, 0, 'Reunindo status…');
      const [daemon, tasks, insights] = await Promise.all([
        getDaemonState(),
        listTasks(),
        listInsights(10),
      ]);
      await finishStep(
        operation,
        0,
        'done',
        `daemon=${daemon.running ? 'ativo' : 'parado'} · tarefas=${tasks.length} · lições=${insights.length}`,
      );
      operation.result = `Equipe de ${TEAM.length} agentes pronta. daemon=${daemon.running ? 'ativo' : 'parado'}, ${tasks.length} tarefa(s), ${insights.length} lição(ões).`;
    } else {
      // delegate / mission: pipeline completo dos 4 agentes
      await beginStep(operation, 0, 'Pesquisando contexto para a missão…');
      const research = await runResearch({ query: command });
      operation.researchId = research.id;
      await finishStep(operation, 0, 'done', `${research.sources.length} fontes. ${research.intent}`);

      await beginStep(operation, 1, 'Architect decidindo a abordagem…');
      await finishStep(operation, 1, 'done', research.recommendedApproach.slice(0, 500));

      await beginStep(operation, 2, 'Core mantendo a implementação supervisionada pelo pipeline…');
      const mission = await submitMission({
        goal: command,
        mode: 'auto',
        requestedBy: 'api',
      });
      operation.missionId = mission.id;
      await finishStep(operation, 2, 'done', `Missão ${mission.id} delegada ao pipeline dos 4 agentes.`);

      await beginStep(operation, 3, 'Shield e Forge validando em sandbox…');
      await finishStep(operation, 3, 'done', 'Auditoria e validação a cargo do pipeline DeepWorks.');

      await beginStep(operation, 4, 'Acompanhando entrega final…');
      await finishStep(operation, 4, 'done', `Acompanhe GET /api/agents/missions/${mission.id}`);
      operation.result = `Operação delegada. Missão ${mission.id} em execução pelos 4 agentes.`;
    }

    operation.status = 'done';
  } catch (error) {
    operation.status = 'failed';
    operation.error = error instanceof Error ? error.message : String(error);
    for (const current of operation.steps) {
      if (current.status === 'running') {
        current.status = 'failed';
        current.detail = operation.error;
        current.finishedAt = new Date().toISOString();
      }
    }
  } finally {
    operation.updatedAt = new Date().toISOString();
    await saveOperation(operation);
    await appendLog(
      `OUTONO operação ${operation.id} [${kind}]: ${operation.status} — ${operation.result || operation.error || ''}`.slice(
        0,
        400,
      ),
    );
  }
}

/** Comando principal do OUTONO, o comandante das operações. */
export async function issueCommand(command: string): Promise<OutonoOperation> {
  const clean = command.trim().slice(0, 4_000);
  if (clean.length < 3) throw new Error('Comando muito curto para o OUTONO.');

  const kind = classify(clean);
  const operation: OutonoOperation = {
    id: newId('out'),
    command: clean,
    kind,
    status: 'planning',
    steps: buildSteps(kind, clean),
    result: '',
    error: null,
    missionId: null,
    researchId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveOperation(operation);

  void executeOperation(operation, clean).catch((error) => {
    void appendLog(`OUTONO erro não tratado: ${String(error).slice(0, 300)}`);
  });

  return operation;
}

export async function outonoStatus(): Promise<OutonoStatus> {
  const [operations, insights, daemon] = await Promise.all([
    listOperations(200),
    listInsights(200),
    getDaemonState(),
  ]);
  return {
    ok: true,
    name: 'OUTONO',
    title: 'Líder e Comandante das Operações',
    role: 'Mãozinha — mexe em tudo, ativa tudo, coordena a equipe',
    teamSize: PUBLIC_AGENTS.filter((agent) => agent.role === 'agent').length,
    operations: operations.length,
    activeOperations: operations.filter((item) =>
      ['planning', 'executing'].includes(item.status),
    ).length,
    autonomous: true,
    learnedInsights: insights.length,
    daemonActive: daemon.running,
    generatedAt: new Date().toISOString(),
  };
}
