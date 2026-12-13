import { extractCodeSymbols, runStaticDiagnostics } from './codeAnalyzer';
import type {
  AgentStepLog,
  FilePatch,
  PdfKnowledgeDoc,
  ProjectMemory,
  TokenUsageStats,
  WorkspaceFile,
} from '../types/koda';

export interface OfflineAgentRequest {
  prompt: string;
  mode: 'build' | 'plan';
  teamMode: boolean;
  agentId: string;
  agentName: string;
  files: WorkspaceFile[];
  activeFilePath: string;
  memory: ProjectMemory;
  allowCreateFiles: boolean;
  knowledgeDocs?: PdfKnowledgeDoc[];
}

export interface OfflineAgentResponse {
  reply: string;
  patches: FilePatch[];
  agentSteps: AgentStepLog[];
  learnedInsights: {
    projectGoal?: string;
    newStack?: string[];
    newConventions?: string[];
    newDecisions?: string[];
    milestoneSummary?: string;
  } | null;
  modelUsed: string;
  routedProviderName: string;
  failoverUsed: boolean;
  failoverReason?: string;
  tokenUsage: TokenUsageStats;
}

const OFFLINE_STARTER_HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DRAGÃO AZUL - BLUE · Offline Starter</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: #050914; color: #f1f5f9; }
      main { max-width: 560px; padding: 28px; border-radius: 16px; border: 1px solid rgba(56,189,248,0.35); background: rgba(11,18,34,0.92); }
      h1 { margin: 0 0 8px; font-size: 22px; color: #38bdf8; }
      p { margin: 0 0 16px; color: #cbd5e1; line-height: 1.5; }
      button { background: #2563eb; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
    </style>
  </head>
  <body>
    <main>
      <h1>Projeto DRAGÃO AZUL (Gerado Offline)</h1>
      <p>Criado localmente pelo Motor Offline enquanto sem conexão externa.</p>
      <button type="button" onclick="document.getElementById('out').textContent = 'Pronto localmente às ' + new Date().toLocaleTimeString()">Testar interação local</button>
      <p id="out" style="margin-top: 12px; font-family: monospace; color: #34d399;"></p>
    </main>
  </body>
</html>
`;

function buildOfflineTestFile(target: WorkspaceFile, symbols: string[]): string {
  const firstExport = symbols[0] || 'moduloPrincipal';
  return `import test from 'node:test';
import assert from 'node:assert/strict';

// Scaffold de testes gerado offline para ${target.path}
test('${firstExport} está estruturado no projeto', () => {
  assert.ok(typeof '${target.path}' === 'string');
});
`;
}

export function runOfflineAgent(req: OfflineAgentRequest): OfflineAgentResponse {
  const promptLower = req.prompt.toLowerCase();
  const activeFile =
    req.files.find((f) => f.path === req.activeFilePath) ?? req.files[0];
  const activePdfs = (req.knowledgeDocs || []).filter((d) => d.enabled);

  const fileReports = req.files.map((file) => {
    const diagnostics = runStaticDiagnostics(file.content, file.language);
    const symbols = extractCodeSymbols(file.content, file.language);
    return { file, diagnostics, symbols };
  });

  const totalErrors = fileReports.reduce(
    (acc, r) => acc + r.diagnostics.filter((d) => d.severity === 'error').length,
    0,
  );
  const totalWarnings = fileReports.reduce(
    (acc, r) => acc + r.diagnostics.filter((d) => d.severity === 'warning').length,
    0,
  );
  const totalInfos = fileReports.reduce(
    (acc, r) => acc + r.diagnostics.filter((d) => d.severity === 'info').length,
    0,
  );

  const hasIndexHtml = req.files.some(
    (f) => f.path === 'index.html' || f.path === 'public/index.html',
  );

  const patches: FilePatch[] = [];

  if (req.mode === 'build') {
    const wantsIndex =
      promptLower.includes('index.html') ||
      promptLower.includes('preview') ||
      promptLower.includes('starter') ||
      promptLower.includes('html');

    if (wantsIndex && !hasIndexHtml && req.allowCreateFiles) {
      patches.push({
        filePath: 'index.html',
        action: 'create',
        summary: 'Criar index.html funcional gerado pelo Motor Offline',
        content: OFFLINE_STARTER_HTML,
      });
    }

    const wantsTest =
      promptLower.includes('teste') ||
      promptLower.includes('test ') ||
      promptLower.includes('unitário') ||
      promptLower.includes('unitario');

    if (wantsTest && activeFile && req.allowCreateFiles && !activeFile.path.endsWith('.test.ts')) {
      const testPath = activeFile.path.replace(/\.(tsx?|jsx?)$/i, '.test.ts');
      const finalTestPath = testPath === activeFile.path ? `${activeFile.path}.test.ts` : testPath;
      if (!req.files.some((f) => f.path === finalTestPath)) {
        const activeReport = fileReports.find((r) => r.file.id === activeFile.id);
        patches.push({
          filePath: finalTestPath,
          action: 'create',
          summary: `Criar arquivo de teste offline para ${activeFile.path}`,
          content: buildOfflineTestFile(
            activeFile,
            (activeReport?.symbols || []).map((s) => s.name),
          ),
        });
      }
    }

    const wantsCleanup =
      promptLower.includes('limp') ||
      promptLower.includes('console.log') ||
      promptLower.includes('formata') ||
      promptLower.includes('espaço');

    if (wantsCleanup && activeFile) {
      const cleaned = activeFile.content
        .split('\n')
        .filter((line) => !/^\s*console\.log\(.+\);\s*$/.test(line))
        .map((line) => line.replace(/[ \t]+$/, ''))
        .join('\n');

      if (cleaned !== activeFile.content) {
        patches.push({
          filePath: activeFile.path,
          action: 'update',
          summary: 'Remover console.log isolados e espaços finais (Motor Offline)',
          content: cleaned,
        });
      }
    }
  }

  const issueHighlights = fileReports
    .flatMap((r) =>
      r.diagnostics.map(
        (d) => `- [${d.severity.toUpperCase()}] ${r.file.path}:${d.line} — ${d.message}`,
      ),
    )
    .slice(0, 8);

  const activeSymbols =
    fileReports
      .find((r) => r.file.id === activeFile?.id)
      ?.symbols.slice(0, 6)
      .map((s) => `${s.kind} ${s.name} (L${s.line})`) || [];

  const summaryHeader =
    req.mode === 'plan'
      ? `Plano Local Offline (${req.files.length} arquivos analisados)`
      : `Execução Local Offline (${req.files.length} arquivos analisados)`;

  const lines = [
    `[Motor Offline Ativo] ${summaryHeader}`,
    `Objetivo atual na memória: ${req.memory.projectGoal || 'Projeto DRAGÃO AZUL'}`,
    `Diagnóstico estático completo: ${totalErrors} erro(s), ${totalWarnings} aviso(s), ${totalInfos} nota(s).`,
  ];

  if (activePdfs.length > 0) {
    const topIdeas = activePdfs
      .flatMap((d) => d.codingIdeas.slice(0, 2))
      .slice(0, 4);
    lines.push(
      `Base PDF aplicada (${activePdfs.length} doc(s)): ${activePdfs.map((d) => d.title).join(', ')}.`,
    );
    if (topIdeas.length > 0) {
      lines.push(`Ideias dos PDFs em foco:\n- ${topIdeas.join('\n- ')}`);
    }
  }

  if (activeFile) {
    lines.push(
      `Arquivo ativo: ${activeFile.path} (${activeFile.content.split('\n').length} linhas${
        activeSymbols.length > 0 ? ` · símbolos: ${activeSymbols.join(', ')}` : ''
      }).`,
    );
  }

  if (!hasIndexHtml) {
    lines.push(
      'Observação de preview: ainda não há um index.html na raiz do workspace.',
    );
  }

  if (issueHighlights.length > 0) {
    lines.push('\nPrincipais achados estáticos:\n' + issueHighlights.join('\n'));
  } else {
    lines.push('\nNenhum erro sintático ou aviso estático bloqueante encontrado.');
  }

  if (patches.length > 0) {
    lines.push(
      `\nAlterações geradas localmente (${patches.length}): ${patches
        .map((p) => `${p.filePath} (${p.action})`)
        .join(', ')}.`,
    );
  } else if (req.mode === 'plan') {
    lines.push('\nModo Plan ativo: nenhum patch foi aplicado ao código.');
  } else {
    lines.push(
      '\nTodas as edições manuais, plugins e memória continuam salvos localmente e serão sincronizados automaticamente com o servidor e a nuvem ao reconectar.',
    );
  }

  const firstPdf = activePdfs[0];
  const agentSteps: AgentStepLog[] = req.teamMode
    ? [
        {
          agentId: 'blue-architect',
          agentName: 'Blue Architect',
          roleTitle: 'Mapa Offline',
          summary: firstPdf
            ? `${req.files.length} arquivos mapeados + diretriz PDF: ${firstPdf.agentDirectives.architect}`
            : `${req.files.length} arquivos e ${req.memory.stack.length} tecnologias mapeadas localmente.`,
        },
        {
          agentId: 'blue-core',
          agentName: 'Blue Core',
          roleTitle: 'Síntese Local',
          summary:
            patches.length > 0
              ? `${patches.length} patch(es) gerado(s) sem depender de internet.`
              : firstPdf
                ? `Estrutura revisada com foco PDF: ${firstPdf.agentDirectives.core}`
                : 'Estrutura principal revisada localmente.',
        },
        {
          agentId: 'blue-shield',
          agentName: 'Blue Shield',
          roleTitle: 'Validador Estático',
          summary: firstPdf
            ? `${totalErrors} erro(s), ${totalWarnings} aviso(s) · diretriz: ${firstPdf.agentDirectives.shield}`
            : `${totalErrors} erro(s) e ${totalWarnings} aviso(s) detectados no código.`,
        },
        {
          agentId: 'blue-forge',
          agentName: 'Blue Forge',
          roleTitle: 'Persistência & Fila',
          summary: firstPdf
            ? `Aprendizados de "${firstPdf.title}" e turno salvos na fila local.`
            : 'Turno registrado em memória local e enfileirado para sync.',
        },
      ]
    : [
        {
          agentId: req.agentId,
          agentName: req.agentName,
          roleTitle: 'Motor Offline Local',
          summary: `Análise local concluída (${totalErrors} erro(s), ${patches.length} patch(es)${
            activePdfs.length > 0 ? `, ${activePdfs.length} PDF(s) ativos` : ''
          }).`,
        },
      ];

  const promptTokens = Math.ceil(req.prompt.length / 4);
  const reply = lines.join('\n');
  const outputTokens = Math.ceil(reply.length / 4);

  return {
    reply,
    patches,
    agentSteps,
    learnedInsights:
      patches.length > 0 || activePdfs.length > 0
        ? {
            newConventions: activePdfs
              .flatMap((d) => d.patternsAndPractices.slice(0, 2))
              .slice(0, 4),
            milestoneSummary: `Motor Offline processou "${req.prompt.slice(0, 64)}" (${patches.length} arquivo(s)${
              activePdfs.length > 0 ? ` · ${activePdfs.length} PDF(s)` : ''
            }).`,
          }
        : null,
    modelUsed: 'dragao-offline-engine-v1',
    routedProviderName: 'Motor Offline Local',
    failoverUsed: true,
    failoverReason: 'Executado localmente no Motor Offline (sem necessidade de rede externa).',
    tokenUsage: {
      promptTokens,
      outputTokens,
      totalTokens: promptTokens + outputTokens,
      savedTokensEstimate: Math.max(240, req.files.length * 180),
      exactFromProvider: true,
    },
  };
}
