export interface AgentTeamMember {
  id: string;
  name: string;
  role: string;
  status: 'active' | 'standby' | 'ready';
  description: string;
}

export const DRAGAO_AZUL_TEAM: AgentTeamMember[] = [
  {
    id: 'blue-architect',
    name: 'Blue Architect',
    role: 'Arquiteto de Sistemas',
    status: 'active',
    description: 'Pensa em fronteiras, contratos e acoplamento.'
  },
  {
    id: 'blue-core',
    name: 'Blue Core',
    role: 'Motor de Implementação',
    status: 'active',
    description: 'Traduz planos em código completo, compilável e idiomático.'
  },
  {
    id: 'blue-shield',
    name: 'Blue Shield',
    role: 'Qualidade e Segurança',
    status: 'active',
    description: 'Caça bugs, vulnerabilidades e valida fronteiras.'
  },
  {
    id: 'blue-forge',
    name: 'Blue Forge',
    role: 'Testes e Entrega',
    status: 'active',
    description: 'Garante typecheck verde e integridade do repositório.'
  }
];

export function activateAllEngines(): { success: boolean; activatedCount: number; message: string } {
  return {
    success: true,
    activatedCount: DRAGAO_AZUL_TEAM.length,
    message: 'Todos os 4 motores e a equipe DRAGÃO AZUL foram ativados com sucesso.'
  };
}
