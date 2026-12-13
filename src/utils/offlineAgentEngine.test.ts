import test from 'node:test';
import assert from 'node:assert/strict';
import { runOfflineAgent } from './offlineAgentEngine';
import { INITIAL_PROJECT_MEMORY, STARTER_WORKSPACE_FILES } from '../data/marketCatalog';

test('runOfflineAgent creates index.html patch in build mode when requested and missing', () => {
  const withoutHtml = STARTER_WORKSPACE_FILES.filter((f) => f.path !== 'index.html');
  const result = runOfflineAgent({
    prompt: 'Valide o código e crie um index.html inicial para preview',
    mode: 'build',
    teamMode: true,
    agentId: 'blue-core',
    agentName: 'Blue Core',
    files: withoutHtml,
    activeFilePath: withoutHtml[0].path,
    memory: INITIAL_PROJECT_MEMORY,
    allowCreateFiles: true,
  });

  assert.equal(result.agentSteps.length, 4);
  assert.equal(result.modelUsed, 'dragao-offline-engine-v1');
  assert.equal(
    result.patches.some((p) => p.filePath === 'index.html' && p.action === 'create'),
    true,
  );
  assert.match(result.reply, /Motor Offline Ativo/);
});

test('runOfflineAgent never returns patches in plan mode', () => {
  const result = runOfflineAgent({
    prompt: 'Crie index.html e novos testes unitários',
    mode: 'plan',
    teamMode: false,
    agentId: 'blue-architect',
    agentName: 'Blue Architect',
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    memory: INITIAL_PROJECT_MEMORY,
    allowCreateFiles: true,
  });

  assert.equal(result.agentSteps.length, 1);
  assert.equal(result.patches.length, 0);
  assert.match(result.reply, /Modo Plan ativo/);
});

test('runOfflineAgent runs static diagnostics and creates unit test scaffold when asked', () => {
  const result = runOfflineAgent({
    prompt: 'Limpe console.log e crie teste unitário',
    mode: 'build',
    teamMode: false,
    agentId: 'blue-shield',
    agentName: 'Blue Shield',
    files: [
      {
        id: 'f1',
        path: 'src/calc.ts',
        language: 'TypeScript',
        content: 'export function sum(a: any, b: number) {\n  console.log(a);\n  return a + b;\n}\n',
      },
    ],
    activeFilePath: 'src/calc.ts',
    memory: INITIAL_PROJECT_MEMORY,
    allowCreateFiles: true,
  });

  assert.match(result.reply, /WARNING/);
  assert.equal(result.patches.some((p) => p.filePath === 'src/calc.test.ts'), true);
});

test('runOfflineAgent injects active PDF knowledge ideas and directives across all 4 agents', () => {
  const result = runOfflineAgent({
    prompt: 'Aplique as ideias do PDF no codigo',
    mode: 'plan',
    teamMode: true,
    agentId: 'blue-core',
    agentName: 'Blue Core',
    files: STARTER_WORKSPACE_FILES,
    activeFilePath: STARTER_WORKSPACE_FILES[0].path,
    memory: INITIAL_PROJECT_MEMORY,
    allowCreateFiles: true,
    knowledgeDocs: [
      {
        id: 'pdf_test',
        fileName: 'arquitetura-pro.pdf',
        sizeBytes: 2048,
        uploadedAt: '2026-12-13T10:00:00.000Z',
        enabled: true,
        extractionMode: 'gemini-multimodal',
        title: 'Arquitetura Limpa + Criatividade',
        summary: 'Separar dominio puro de componentes UI e aplicar tipografia tabular.',
        codingIdeas: ['Separar regras puras em utils testaveis'],
        patternsAndPractices: ['Clean Architecture por camadas'],
        agentDirectives: {
          architect: 'Desacoplar servicos e utilitarios puros',
          core: 'Modularizar hooks e tipagem estrita',
          shield: 'Validar entradas e bordas nas APIs',
          forge: 'Cobrir funcoes puras com node:test',
        },
        rawExcerpt: 'Arquitetura Limpa...',
      },
    ],
  });

  assert.match(result.reply, /Base PDF aplicada/);
  assert.match(result.reply, /Separar regras puras em utils testaveis/);
  assert.match(result.agentSteps[0].summary, /Desacoplar servicos/);
  assert.ok(result.learnedInsights?.newConventions?.includes('Clean Architecture por camadas'));
});
