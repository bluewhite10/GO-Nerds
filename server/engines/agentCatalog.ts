import type { AgentPublicProfile } from '../../src/types/agents';

const OUTONO_PROFILE: AgentPublicProfile = {
  id: 'outono',
  role: 'commander',
  legacyId: 'outono',
  name: 'OUTONO',
  title: 'Líder e Comandante das Operações',
  emoji: '🍂',
  stageOrder: 0,
  tagline: 'A mãozinha que mexe em tudo e ativa tudo',
  description:
    'Comandante da equipe. Interpreta comandos de alto nível, ativa sistemas, delega missões aos 4 agentes, supervisiona a execução e garante que tudo seja entregue. É o chefe das operações — como um humano que pode mexer e ativar tudo.',
  mindset:
    'Liderança executional: transforma intenção em operação, escolhe quem faz o quê, ativa o que for preciso e nunca perde o controle do resultado.',
  capabilities: [
    { id: 'command', label: 'Comando', description: 'Interpreta ordens e coordena a equipe.' },
    { id: 'activate', label: 'Ativação', description: 'Liga daemon, motores, pesquisa e aprendizado.' },
    { id: 'delegate', label: 'Delegação', description: 'Distribui missões aos 4 agentes.' },
    { id: 'supervise', label: 'Supervisão', description: 'Acompanha e reporta cada operação.' },
  ],
  specialties: ['liderança', 'operações', 'ativo tudo', 'delegação', 'supervisão'],
  defaultMode: 'auto',
  recommendedMission: 'Ative todos os sistemas e coordene os 4 agentes para melhorar o projeto.',
  endpoint: '/api/agents/outono/command',
};

export const PUBLIC_AGENTS: AgentPublicProfile[] = [
  OUTONO_PROFILE,
  {
    id: 'architect',
    role: 'agent',
    legacyId: 'blue-architect',
    name: 'Blue Architect',
    title: 'Arquiteto Profundo',
    emoji: '🧭',
    stageOrder: 1,
    tagline: 'Planeja antes de escrever',
    description:
      'Mapeia a estrutura do projeto, define contratos entre módulos, prevê gargalos e entrega o plano técnico. É o cérebro estratégico que decide a menor mudança correta.',
    mindset:
      'Pensa em fronteiras, acoplamento e escalabilidade. Escolhe a intervenção mínima que resolve a causa raiz sem gerar dívida técnica.',
    capabilities: [
      { id: 'design', label: 'Design modular', description: 'Arquitetura multi-arquivo e contratos claros.' },
      { id: 'research', label: 'Pesquisa', description: 'Coleta contexto do projeto e da web antes de decidir.' },
      { id: 'plan', label: 'Plano técnico', description: 'Lista arquivos, riscos e critérios de aceite.' },
    ],
    specialties: ['arquitetura', 'planejamento', 'contratos', 'decisões', 'refatoração'],
    defaultMode: 'plan',
    recommendedMission: 'Analise a arquitetura e proponha a evolução mais segura do projeto.',
    endpoint: '/api/agents/architect',
  },
  {
    id: 'core',
    role: 'agent',
    legacyId: 'blue-core',
    name: 'Blue Core',
    title: 'Engenheiro de Implementação',
    emoji: '⚙️',
    stageOrder: 2,
    tagline: 'Transforma plano em código limpo',
    description:
      'Implementa código completo, compilável e idiomático. Cria módulos, aplica refatorações e respeita rigorosamente os padrões do repositório.',
    mindset:
      'Escreve código que um time manteria com orgulho: funções puras, nomes explícitos, sem atalhos e sem código morto.',
    capabilities: [
      { id: 'implement', label: 'Implementação', description: 'Código completo e tipado.' },
      { id: 'refactor', label: 'Refatoração', description: 'Melhora estrutura preservando comportamento.' },
      { id: 'create', label: 'Criação', description: 'Novos utilitários, serviços e componentes.' },
    ],
    specialties: ['código', 'typescript', 'react', 'funções puras', 'refatoração'],
    defaultMode: 'build',
    recommendedMission: 'Implemente uma camada de validação robusta e tratamento de erros.',
    endpoint: '/api/agents/core',
  },
  {
    id: 'shield',
    role: 'agent',
    legacyId: 'blue-shield',
    name: 'Blue Shield',
    title: 'Auditor & Debugger Profundo',
    emoji: '🛡️',
    stageOrder: 3,
    tagline: 'Caça bugs e endurece o sistema',
    description:
      'Inspeciona o código em busca de falhas lógicas, edge cases, entradas não sanitizadas e vulnerabilidades. Corrige patches frágeis antes da entrega.',
    mindset:
      'Nunca aprova código que esconde falhas. Valida fronteiras, falha rápido e transforma bugs silenciosos em erros claros e acionáveis.',
    capabilities: [
      { id: 'debug', label: 'Depuração', description: 'Encontra a causa raiz de bugs.' },
      { id: 'security', label: 'Segurança', description: 'Hardening e validação de entradas.' },
      { id: 'review', label: 'Auditoria', description: 'Revisão de qualidade e regras de limpeza.' },
    ],
    specialties: ['bugs', 'segurança', 'auditoria', 'edge cases', 'validação'],
    defaultMode: 'build',
    recommendedMission: 'Audite o projeto procurando bugs, falhas de segurança e casos de borda.',
    endpoint: '/api/agents/shield',
  },
  {
    id: 'forge',
    role: 'agent',
    legacyId: 'blue-forge',
    name: 'Blue Forge',
    title: 'Engenheiro de Testes & Entrega',
    emoji: '🔨',
    stageOrder: 4,
    tagline: 'Valida, testa e entrega',
    description:
      'Cria suítes de testes, valida critérios de aceite e garante que typecheck e testes passem antes de consolidar o commit. Só entrega com a suíte verde.',
    mindset:
      'Confiança vem de evidência: testes determinísticos, diffs limpos e commit atômico. Nada é entregue sem validação.',
    capabilities: [
      { id: 'tests', label: 'Testes', description: 'Suítes com node:test e assert/strict.' },
      { id: 'validate', label: 'Validação', description: 'Typecheck, testes e integridade.' },
      { id: 'deliver', label: 'Entrega', description: 'Commit limpo e histórico organizado.' },
    ],
    specialties: ['testes', 'qualidade', 'commit', 'validação', 'ci'],
    defaultMode: 'build',
    recommendedMission: 'Crie testes completos e valide que o projeto está pronto para entrega.',
    endpoint: '/api/agents/forge',
  },
];

export function findAgent(idOrLegacy: string): AgentPublicProfile | undefined {
  const value = idOrLegacy.trim().toLowerCase();
  return PUBLIC_AGENTS.find((agent) => agent.id === value || agent.legacyId === value);
}

export function agentSummary(): Array<Record<string, unknown>> {
  return PUBLIC_AGENTS.map((agent) => ({
    id: agent.id,
    name: agent.name,
    title: agent.title,
    stageOrder: agent.stageOrder,
    tagline: agent.tagline,
    specialties: agent.specialties,
    endpoint: agent.endpoint,
  }));
}
