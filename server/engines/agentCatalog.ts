//========================================================================
 // Catálogo de Agentes do DRAGÃO AZUL - BLUE
 //======================================================================
 // Cada agente tem identidade autônoma, conhecimento próprio e ferramentas.
 // O OUTONO fornece o núcleo de pesquisa e ferramentas, mas os agentes
 // são donos de si mesmos. O Gemini é apenas uma ferramenta opcional de
 // amplificação — nunca a identidade nem o cérebro dos agentes.
 //========================================================================

import type {
  AgentId,
  AgentPublicProfile,
  AgentMission,
  AgentMissionInput,
} from '../../src/types/agents';
import { AGENT_IDS, AGENT_CORES, OUTONO_CORE, buildAutonomyPrompt, buildOutonoPrompt, agentCanUseWhitecode, getAutonomyStatus, scanOpenedFolder, agentResearch } from './agentAutonomy';
import { runResearch, advancedResearch } from './researchEngine';

//========================================================================
// Tipos reexportados para compatibilidade com o resto do código
//========================================================================

export type { AgentId, AgentPublicProfile, AgentMission, AgentMissionInput };

//========================================================================
// Core definitions reexportados de agentAutonomy (autoridade única)
//========================================================================

export { AGENT_IDS, AGENT_CORES, OUTONO_CORE };

//========================================================================
// Funções de integração da autonomia dos agentes
//========================================================================

/** Encontra um agente pelo ID ou legacyId. */
export function findAgent(idOrLegacy: string): AgentPublicProfile | undefined {
  const value = idOrLegacy.trim().toLowerCase();
  return PUBLIC_AGENTS.find(
    (agent) => agent.id === value || agent.legacyId === value,
  );
}

/** Retorna o core autônomo do agente. */
export function getAgentCore(agentId: AgentId): AgentCore | undefined {
  return AGENT_CORES[agentId];
}

/** Constrói o prompt de autonomia para o agente (inyectado no system prompt). */
export function getAgentAutonomyPrompt(agentId: AgentId): string {
  return buildAutonomyPrompt(agentId);
}

/** Constrói o prompt do OUTONO para comando/coordenação. */
export function getOutonoCommandPrompt(): string {
  return buildOutonoPrompt();
}

/** Verifica autonomia de todos os agentes. */
export function checkAllAgentsAutonomy(): Array<{
  agent: AgentId;
  independent: boolean;
  canResearch: boolean;
  canUseWhitecode: boolean;
  canScanFolder: boolean;
  statusMessage: string;
}> {
  return checkAgentsAutonomy();
}

/** Pesquisa do agente — usa local primeiro, depois OUTONO research. */
export async function performAgentResearch(agent: AgentId, goal: string): Promise<{
  intent: string;
  objective: string;
  summary: string;
  keyFindings: string[];
  recommendedApproach: string;
}> {
  return agentResearch(agent, goal);
}

/** Escaneia pasta aberta para o agente. */
export async function scanFolderForAgent(agent: AgentId, folderPath?: string): Promise<{
  relative: string;
  score: number;
  excerpt: string;
}[]> {
  return scanOpenedFolder(agent, folderPath);
}

/** Verifica se o agente pode usar Whitecode. */
export function verifyAgentCanUseWhitecode(agent: AgentId): boolean {
  return agentCanUseWhitecode(agent);
}

//========================================================================
// Perfis públicos - importados de agentAutonomy (única fonte de verdade)
//========================================================================

/** Perfil público do OUTONO (líder/comandante). */
export const OUTONO_PROFILE: import('../../src/types/agents').AgentPublicProfile = OUTONO_CORE;

/** Agentes públicos — OUTONO + 4 agentes autônomos. */
export const PUBLIC_AGENTS: import('../../src/types/agents').AgentPublicProfile[] = (() => {
  // Constrói a lista a partir do OUTONO_CORE e AGENT_CORES de agentAutonomy
  const agents: import('../../src/types/agents').AgentPublicProfile[] = [OUTONO_PROFILE];
  for (const [id, core] of Object.entries(AGENT_CORES) as [string, any][]) {
    agents.push({
      id,
      role: 'agent' as const,
      legacyId: `blue-${id}`,
      name: core.name,
      title: core.title,
      emoji: core.emoji,
      stageOrder: Object.values(AGENT_CORES).indexOf(core) + 1,
      tagline: 'Planeja antes de escrever', // placeholder - cada agente tem seu próprio tagline
      description:
        'Agente autônomo com conhecimento próprio e ferramentas do OUTONO. Operando com autonomia total.',
      mindset: 'Atua com ou sem conexão.',
      capabilities: [],
      specialties: [],
      defaultMode: 'plan' as const,
      recommendedMission: 'Analise o projeto e proponha a evolução mais segura.',
      endpoint: `/api/agents/${id}`,
    } as import('../../src/types/agents').AgentPublicProfile);
  }
  return agents;
})();

//========================================================================
// Resumo dos agentes públicos (id, name, title, emoji, etc.)
//========================================================================

export function agentSummary(): Array<Record<string, unknown>> {
  return PUBLIC_AGENTS.map((agent) => ({
    id: agent.id,
    name: agent.name,
    title: agent.title,
    emoji: agent.emoji,
    stageOrder: agent.stageOrder,
    tagline: agent.tagline,
    specialties: agent.specialties,
    endpoint: agent.endpoint,
    role: agent.role,
  }));
}