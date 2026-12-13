import type { PdfAgentDirectives, PdfKnowledgeDoc } from '../types/koda';

export const CLOUD_PDF_LIMITS = {
  maxDocs: 20,
  maxTitleChars: 140,
  maxSummaryChars: 1200,
  maxIdeaItems: 10,
  maxIdeaChars: 240,
  maxPatternItems: 10,
  maxPatternChars: 240,
  maxDirectiveChars: 420,
  maxSuggestedPromptChars: 500,
  maxExcerptChars: 2000,
} as const;

export interface OfflinePdfTextResult {
  isPdfHeader: boolean;
  extractedText: string;
  extractedChars: number;
  readable: boolean;
}

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 1;
      } else if (next === 'r') {
        out += ' ';
        i += 1;
      } else if (next === 't') {
        out += ' ';
        i += 1;
      } else if (next === '(' || next === ')' || next === '\\') {
        out += next;
        i += 1;
      } else if (/[0-7]/.test(next)) {
        const octMatch = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
        if (octMatch) {
          const code = parseInt(octMatch[0], 8);
          if (code >= 32 && code <= 255) {
            out += String.fromCharCode(code);
          }
          i += octMatch[0].length;
        }
      } else {
        out += next;
        i += 1;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

export function extractBasicOfflinePdfText(bytes: Uint8Array): OfflinePdfTextResult {
  if (!bytes || bytes.length < 5) {
    return {
      isPdfHeader: false,
      extractedText: '',
      extractedChars: 0,
      readable: false,
    };
  }

  const head = new TextDecoder('latin1').decode(bytes.slice(0, Math.min(bytes.length, 32)));
  const isPdfHeader = head.includes('%PDF-');
  if (!isPdfHeader) {
    return {
      isPdfHeader: false,
      extractedText: '',
      extractedChars: 0,
      readable: false,
    };
  }

  const rawText = new TextDecoder('latin1').decode(bytes.slice(0, Math.min(bytes.length, 2_500_000)));
  const fragments: string[] = [];

  // Extract literal PDF strings inside text showing operators (Tj / TJ / ')
  const tjRegex = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|')/g;
  let match: RegExpExecArray | null;
  while ((match = tjRegex.exec(rawText)) !== null) {
    const decoded = decodePdfLiteralString(match[1]).replace(/\s+/g, ' ').trim();
    if (decoded.length >= 2 && /[a-zA-ZÀ-ÿ0-9]/.test(decoded)) {
      fragments.push(decoded);
    }
    if (fragments.length > 600) break;
  }

  const tjArrayRegex = /\[((?:[^[\]]|\n)*?)\]\s*TJ/g;
  while ((match = tjArrayRegex.exec(rawText)) !== null) {
    const inner = match[1];
    const litRegex = /\(((?:\\.|[^\\()])*)\)/g;
    let litMatch: RegExpExecArray | null;
    const parts: string[] = [];
    while ((litMatch = litRegex.exec(inner)) !== null) {
      parts.push(decodePdfLiteralString(litMatch[1]));
    }
    const joined = parts.join('').replace(/\s+/g, ' ').trim();
    if (joined.length >= 2 && /[a-zA-ZÀ-ÿ0-9]/.test(joined)) {
      fragments.push(joined);
    }
    if (fragments.length > 900) break;
  }

  // Fallback for plain UTF-8/ASCII text blocks inside uncompressed PDF streams
  if (fragments.length === 0) {
    const streamRegex = /stream[\r\n]+([\s\S]{1,120000}?)endstream/g;
    while ((match = streamRegex.exec(rawText)) !== null) {
      const body = match[1];
      const asciiWords = body.match(/[A-Za-zÀ-ÿ0-9_.,;:!?()[\]{}/+\-= ]{18,}/g);
      if (asciiWords) {
        for (const chunk of asciiWords) {
          const clean = chunk.replace(/\s+/g, ' ').trim();
          if (clean.length >= 18 && !clean.includes('endobj') && !clean.includes('/Type')) {
            fragments.push(clean);
          }
          if (fragments.length > 300) break;
        }
      }
    }
  }

  const normalized = fragments
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 12000);

  return {
    isPdfHeader: true,
    extractedText: normalized,
    extractedChars: normalized.length,
    readable: normalized.length >= 16,
  };
}

function splitMeaningfulSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 16 && /[a-zA-ZÀ-ÿ]/.test(s));
}

function pickTopicSentence(
  sentences: string[],
  keywords: RegExp,
  fallback: string,
): string {
  const hit = sentences.find((s) => keywords.test(s));
  return (hit || fallback).slice(0, CLOUD_PDF_LIMITS.maxDirectiveChars);
}

export function buildOfflinePdfKnowledgeDoc(
  fileName: string,
  sizeBytes: number,
  bytes: Uint8Array,
  id?: string,
): PdfKnowledgeDoc {
  const extracted = extractBasicOfflinePdfText(bytes);
  if (!extracted.isPdfHeader) {
    throw new Error(`O arquivo "${fileName}" não possui cabeçalho PDF válido (%PDF).`);
  }
  if (!extracted.readable) {
    throw new Error(
      `Não foi possível extrair texto offline de "${fileName}" (PDF compactado com FlateDecode ou digitalizado). Conecte-se à internet para que o Gemini leia o documento visualmente.`,
    );
  }

  const sentences = splitMeaningfulSentences(extracted.extractedText);
  const titleBase = fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const title = (sentences[0] && sentences[0].length <= 90 ? sentences[0] : titleBase || fileName).slice(
    0,
    CLOUD_PDF_LIMITS.maxTitleChars,
  );

  const summary = (
    sentences.slice(0, 3).join(' ') || extracted.extractedText.slice(0, 420)
  ).slice(0, CLOUD_PDF_LIMITS.maxSummaryChars);

  const codingIdeas = sentences
    .slice(0, 6)
    .map((s) => s.slice(0, CLOUD_PDF_LIMITS.maxIdeaChars));

  const patternsAndPractices = sentences
    .filter((s) =>
      /(arquitetura|padrão|pattern|clean|teste|test|segurança|security|api|estado|state|modular|cache|offline|design|component)/i.test(
        s,
      ),
    )
    .slice(0, 5)
    .map((s) => s.slice(0, CLOUD_PDF_LIMITS.maxPatternChars));

  if (patternsAndPractices.length === 0 && codingIdeas.length > 0) {
    patternsAndPractices.push(codingIdeas[0].slice(0, CLOUD_PDF_LIMITS.maxPatternChars));
  }

  const agentDirectives: PdfAgentDirectives = {
    architect: pickTopicSentence(
      sentences,
      /(arquitetura|módulo|module|camada|layer|contrato|depend|diagram|estrutura)/i,
      `Estruturar módulos e contratos de tipos inspirados em "${title}".`,
    ),
    core: pickTopicSentence(
      sentences,
      /(implement|código|code|função|function|api|estado|fluxo|component|performance)/i,
      `Aplicar código limpo, modularidade e boas práticas de "${title}".`,
    ),
    shield: pickTopicSentence(
      sentences,
      /(segurança|security|valida|sanitiz|erro|error|borda|edge|auth|permis)/i,
      `Validar bordas, entradas e tratamento de erros segundo "${title}".`,
    ),
    forge: pickTopicSentence(
      sentences,
      /(teste|test|qualidade|review|cobertura|refactor|ux|criativ|ui)/i,
      `Gerar testes unitários, refino criativo e registrar aprendizados de "${title}".`,
    ),
  };

  return sanitizePdfKnowledgeForCloud({
    id:
      id ||
      `pdf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fileName,
    sizeBytes,
    uploadedAt: new Date().toISOString(),
    enabled: true,
    extractionMode: 'offline-text',
    title,
    summary,
    codingIdeas,
    patternsAndPractices,
    agentDirectives,
    suggestedPrompt: `Aplique as ideias e padrões do documento "${title}" evoluindo a arquitetura, segurança e criatividade do projeto atual.`,
    rawExcerpt: extracted.extractedText.slice(0, CLOUD_PDF_LIMITS.maxExcerptChars),
  });
}

export function sanitizePdfKnowledgeForCloud(doc: PdfKnowledgeDoc): PdfKnowledgeDoc {
  const cleanId =
    (doc.id || `pdf_${Date.now().toString(36)}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 128) || 'pdf_doc';

  return {
    id: cleanId,
    fileName: (doc.fileName || 'documento.pdf').slice(0, 160),
    sizeBytes: Math.max(0, Math.round(Number(doc.sizeBytes) || 0)),
    uploadedAt: doc.uploadedAt || new Date().toISOString(),
    enabled: Boolean(doc.enabled),
    extractionMode:
      doc.extractionMode === 'gemini-multimodal' ? 'gemini-multimodal' : 'offline-text',
    title: (doc.title || doc.fileName || 'Documento Técnico').slice(
      0,
      CLOUD_PDF_LIMITS.maxTitleChars,
    ),
    summary: (doc.summary || '').slice(0, CLOUD_PDF_LIMITS.maxSummaryChars),
    codingIdeas: (Array.isArray(doc.codingIdeas) ? doc.codingIdeas : [])
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, CLOUD_PDF_LIMITS.maxIdeaItems)
      .map((x) => x.trim().slice(0, CLOUD_PDF_LIMITS.maxIdeaChars)),
    patternsAndPractices: (Array.isArray(doc.patternsAndPractices)
      ? doc.patternsAndPractices
      : []
    )
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, CLOUD_PDF_LIMITS.maxPatternItems)
      .map((x) => x.trim().slice(0, CLOUD_PDF_LIMITS.maxPatternChars)),
    agentDirectives: {
      architect: (doc.agentDirectives?.architect || '').slice(
        0,
        CLOUD_PDF_LIMITS.maxDirectiveChars,
      ),
      core: (doc.agentDirectives?.core || '').slice(
        0,
        CLOUD_PDF_LIMITS.maxDirectiveChars,
      ),
      shield: (doc.agentDirectives?.shield || '').slice(
        0,
        CLOUD_PDF_LIMITS.maxDirectiveChars,
      ),
      forge: (doc.agentDirectives?.forge || '').slice(
        0,
        CLOUD_PDF_LIMITS.maxDirectiveChars,
      ),
    },
    suggestedPrompt: (doc.suggestedPrompt || '').slice(
      0,
      CLOUD_PDF_LIMITS.maxSuggestedPromptChars,
    ),
    rawExcerpt: (doc.rawExcerpt || '').slice(0, CLOUD_PDF_LIMITS.maxExcerptChars),
  };
}

export function buildAgentPdfContext(
  docs: PdfKnowledgeDoc[] | undefined,
  compact = false,
): string {
  const active = (docs || []).filter((d) => d && d.enabled);
  if (active.length === 0) return '';

  const maxTotalChars = compact ? 2200 : 5200;
  const maxDocs = compact ? 3 : 6;
  const lines: string[] = [
    `Base de Conhecimento de PDFs Carregados (${active.length} ativo(s)) — Aplique estas ideias para elevar profissionalismo, engenharia e criatividade:`,
  ];

  for (const doc of active.slice(0, maxDocs)) {
    const block = [
      `• Documento: "${doc.title}" (${doc.fileName})`,
      doc.summary ? `  Síntese: ${doc.summary.slice(0, compact ? 200 : 400)}` : '',
      doc.codingIdeas.length > 0
        ? `  Ideias de código: ${doc.codingIdeas.slice(0, compact ? 2 : 4).join(' | ')}`
        : '',
      doc.patternsAndPractices.length > 0
        ? `  Padrões & Práticas: ${doc.patternsAndPractices.slice(0, compact ? 2 : 4).join(' | ')}`
        : '',
      `  Diretrizes por Agente -> Blue Architect: ${doc.agentDirectives.architect || 'Estruturar módulos limpos.'} | Blue Core: ${doc.agentDirectives.core || 'Implementar com tipagem forte.'} | Blue Shield: ${doc.agentDirectives.shield || 'Blindar bordas e validações.'} | Blue Forge: ${doc.agentDirectives.forge || 'Criar testes e refino criativo.'}`,
    ]
      .filter(Boolean)
      .join('\n');

    if (lines.join('\n').length + block.length > maxTotalChars) break;
    lines.push(block);
  }

  return lines.join('\n');
}

export function formatAgentTeamPdfPrompt(docs: PdfKnowledgeDoc[]): string {
  const active = docs.filter((d) => d.enabled);
  if (active.length === 0) {
    return 'Analise o projeto atual com os 4 Agentes Pioneiros elevando arquitetura, tipagem, testes e acabamento criativo.';
  }
  const titles = active
    .slice(0, 4)
    .map((d) => `"${d.title}"`)
    .join(', ');
  const topIdeas = active
    .flatMap((d) => d.codingIdeas.slice(0, 2))
    .slice(0, 5)
    .join('; ');

  return `Absorvam o conhecimento dos PDFs carregados (${titles}) e apliquem suas melhores ideias de engenharia e criatividade neste workspace. Prioridades extraídas: ${topIdeas || 'arquitetura limpa, validações rigorosas, design refinado e testes unitários.'} Blue Architect planeja a estrutura, Blue Core implementa, Blue Shield blinda a segurança e Blue Forge cria testes + registra as convenções aprendidas.`;
}

export function mergePdfKnowledgeLists(
  localDocs: PdfKnowledgeDoc[],
  remoteDocs: PdfKnowledgeDoc[],
): PdfKnowledgeDoc[] {
  const map = new Map<string, PdfKnowledgeDoc>();
  for (const d of [...localDocs, ...remoteDocs]) {
    if (!d || !d.id) continue;
    const prev = map.get(d.id);
    if (!prev || (Date.parse(d.uploadedAt) || 0) >= (Date.parse(prev.uploadedAt) || 0)) {
      map.set(d.id, sanitizePdfKnowledgeForCloud(d));
    }
  }
  return Array.from(map.values())
    .sort((a, b) => (Date.parse(b.uploadedAt) || 0) - (Date.parse(a.uploadedAt) || 0))
    .slice(0, CLOUD_PDF_LIMITS.maxDocs);
}
