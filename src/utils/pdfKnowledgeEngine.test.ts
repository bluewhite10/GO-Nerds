import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgentPdfContext,
  buildOfflinePdfKnowledgeDoc,
  CLOUD_PDF_LIMITS,
  extractBasicOfflinePdfText,
  formatAgentTeamPdfPrompt,
  mergePdfKnowledgeLists,
  sanitizePdfKnowledgeForCloud,
} from './pdfKnowledgeEngine';

function makeMinimalPdfBytes(bodyContent: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${bodyContent}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length ${stream.length} >>
stream
${stream}
endstream
endobj
trailer
<< /Root 1 0 R >>
%%EOF`;
  return new TextEncoder().encode(pdf);
}

test('extractBasicOfflinePdfText extracts literal text streams and rejects non-PDF input', () => {
  const validBytes = makeMinimalPdfBytes(
    'Arquitetura modular com design limpo e validacao de seguranca nas rotas.',
  );
  const extracted = extractBasicOfflinePdfText(validBytes);
  assert.equal(extracted.isPdfHeader, true);
  assert.equal(extracted.readable, true);
  assert.match(extracted.extractedText, /Arquitetura modular/);

  const invalid = extractBasicOfflinePdfText(new TextEncoder().encode('plain text without pdf'));
  assert.equal(invalid.isPdfHeader, false);
  assert.equal(invalid.readable, false);
});

test('buildOfflinePdfKnowledgeDoc generates 4-agent directives and coding ideas cleanly', () => {
  const bytes = makeMinimalPdfBytes(
    'Guia de Engenharia Criativa. Use arquitetura em camadas com cache offline. Valide seguranca e sanitize entradas. Crie testes unitarios automaticos.',
  );
  const doc = buildOfflinePdfKnowledgeDoc('guia-engenharia.pdf', bytes.length, bytes, 'pdf_1');

  assert.equal(doc.id, 'pdf_1');
  assert.equal(doc.enabled, true);
  assert.equal(doc.extractionMode, 'offline-text');
  assert.ok(doc.codingIdeas.length >= 1);
  assert.ok(doc.agentDirectives.architect.length > 5);
  assert.ok(doc.agentDirectives.core.length > 5);
  assert.ok(doc.agentDirectives.shield.length > 5);
  assert.ok(doc.agentDirectives.forge.length > 5);
});

test('sanitizePdfKnowledgeForCloud enforces strict Firestore character & list bounds', () => {
  const noisy = sanitizePdfKnowledgeForCloud({
    id: 'bad id!@#',
    fileName: 'x'.repeat(220),
    sizeBytes: -10,
    uploadedAt: '2026-12-13T10:00:00.000Z',
    enabled: true,
    extractionMode: 'gemini-multimodal',
    title: 'T'.repeat(300),
    summary: 'S'.repeat(2000),
    codingIdeas: Array.from({ length: 18 }, (_, i) => `Ideia ${i} ` + 'a'.repeat(300)),
    patternsAndPractices: Array.from({ length: 15 }, (_, i) => `Padrao ${i} ` + 'b'.repeat(300)),
    agentDirectives: {
      architect: 'A'.repeat(600),
      core: 'C'.repeat(600),
      shield: 'S'.repeat(600),
      forge: 'F'.repeat(600),
    },
    suggestedPrompt: 'P'.repeat(700),
    rawExcerpt: 'R'.repeat(3000),
  });

  assert.equal(/^[a-zA-Z0-9_-]+$/.test(noisy.id), true);
  assert.equal(noisy.title.length <= CLOUD_PDF_LIMITS.maxTitleChars, true);
  assert.equal(noisy.summary.length <= CLOUD_PDF_LIMITS.maxSummaryChars, true);
  assert.equal(noisy.codingIdeas.length <= CLOUD_PDF_LIMITS.maxIdeaItems, true);
  assert.equal(noisy.patternsAndPractices.length <= CLOUD_PDF_LIMITS.maxPatternItems, true);
  assert.equal(noisy.agentDirectives.architect.length <= CLOUD_PDF_LIMITS.maxDirectiveChars, true);
  assert.equal(noisy.rawExcerpt.length <= CLOUD_PDF_LIMITS.maxExcerptChars, true);
});

test('buildAgentPdfContext respects enabled flag and injects directives for all 4 agents', () => {
  const bytes = makeMinimalPdfBytes(
    'Design System Criativo e Profissional com tipografia tabular e zero ruido visual.',
  );
  const enabledDoc = buildOfflinePdfKnowledgeDoc('design-pro.pdf', bytes.length, bytes, 'pdf_en');
  const disabledDoc = { ...enabledDoc, id: 'pdf_dis', title: 'Ignorado', enabled: false };

  const context = buildAgentPdfContext([enabledDoc, disabledDoc], false);
  assert.match(context, /Blue Architect/);
  assert.match(context, /Blue Core/);
  assert.match(context, /Blue Shield/);
  assert.match(context, /Blue Forge/);
  assert.doesNotMatch(context, /Ignorado/);

  const teamPrompt = formatAgentTeamPdfPrompt([enabledDoc]);
  assert.match(teamPrompt, /Absorvam o conhecimento/);
});

test('mergePdfKnowledgeLists deduplicates by id preferring fresher timestamp', () => {
  const bytes = makeMinimalPdfBytes('Codigo limpo modular e seguro.');
  const older = buildOfflinePdfKnowledgeDoc('a.pdf', bytes.length, bytes, 'pdf_same');
  older.uploadedAt = '2026-12-01T10:00:00.000Z';
  older.title = 'Versao Antiga';

  const newer = { ...older, uploadedAt: '2026-12-13T12:00:00.000Z', title: 'Versao Nova' };
  const merged = mergePdfKnowledgeLists([older], [newer]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'Versao Nova');
});
