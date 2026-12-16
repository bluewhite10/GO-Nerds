import type { IntentAnalysis, WhiteLanguage } from '../../src/types/whitecode';

const ACTION_PATTERNS: Array<{
  intent: IntentAnalysis['intent'];
  pattern: RegExp;
  agent: IntentAnalysis['agent'];
}> = [
  {
    intent: 'fix',
    pattern: /\b(bug|erro|corrigir|consertar|quebrado|falha|parou|não funciona|nao funciona|exception|stack trace)\b/i,
    agent: 'shield',
  },
  {
    intent: 'create',
    pattern: /\b(criar|crie|fazer|faça|faca|construir|gerar|novo|implementar|escrever|build|coding)\b/i,
    agent: 'core',
  },
  {
    intent: 'improve',
    pattern: /\b(melhorar|otimizar|refatorar|limpar|embelezar|bonito|performance|organizar|deixar)\b/i,
    agent: 'architect',
  },
  {
    intent: 'explain',
    pattern: /\b(explicar|explica|o que é|o que e|como funciona|entender|ensinar|meaning|why)\b/i,
    agent: 'architect',
  },
  {
    intent: 'convert',
    pattern: /\b( converter|converter|traduzir|migrar|transformar em|portar)\b/i,
    agent: 'core',
  },
  {
    intent: 'compose',
    pattern: /\b(whitecode|juntar|combinar|agrupar|compor|script grupo|multilinguagem)\b/i,
    agent: 'outono',
  },
  {
    intent: 'deploy',
    pattern: /\b(publicar|deploy|subir|lançar|lancar|github|render|cloudflare|site ar externo|site externo)\b/i,
    agent: 'outono',
  },
];

const LANGUAGE_PATTERNS: Array<[WhiteLanguage, RegExp]> = [
  ['html', /<\/?[a-z]+[\s>]|\b(html|landing page|pagina web|página web)\b/i],
  ['css', /\b(css|estilo|style|responsivo|tailwind)\b|\{[^}]*color\s*:/i],
  ['javascript', /\b(javascript|js|react|node|dom)\b/i],
  ['typescript', /\b(typescript|ts|tipo|interface)\b/i],
  ['python', /\b(python|django|pandas)\b/i],
  ['sql', /\b(sql|banco|database|query|tabela)\b/i],
  ['json', /\b(json|api|payload)\b/i],
  ['shell', /\b(shell|bash|terminal|script sh)\b/i],
];

function normalizeText(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+([,.!?])/g, '$1');
}

/** Analisa a intenção real por trás de uma mensagem informal do usuário. */
export function analyzeIntent(raw: string): IntentAnalysis {
  const normalized = normalizeText(raw);
  const lower = normalized.toLowerCase();

  let intent: IntentAnalysis['intent'] = 'ask';
  let agent: IntentAnalysis['agent'] = 'outono';
  let confidence = 0.45;
  let matchedPattern: RegExp | null = null;

  for (const candidate of ACTION_PATTERNS) {
    if (candidate.pattern.test(lower)) {
      intent = candidate.intent;
      agent = candidate.agent;
      confidence = 0.78;
      matchedPattern = candidate.pattern;
      break;
    }
  }

  const actionVerbs = Array.from(
    new Set(
      (lower.match(/\b(criar|crie|fazer|corrigir|melhorar|explicar|converter|publicar|juntar|gerar|testar|auditar|implementar)\b/g) ??
        []).map((verb) => verb.replace(/^./, (c) => c.toUpperCase())),
    ),
  );

  let targetLanguage: WhiteLanguage | 'auto' = 'auto';
  const clues: string[] = [];
  for (const [language, pattern] of LANGUAGE_PATTERNS) {
    if (pattern.test(lower)) {
      targetLanguage = language;
      clues.push(`linguagem detectada: ${language}`);
      break;
    }
  }

  if (matchedPattern) clues.push(`ação detectada: ${intent}`);
  if (lower.includes('bonito') || lower.includes('bonita')) clues.push('usuário valoriza estética');
  if (lower.includes('rápido') || lower.includes('rapido')) clues.push('usuário valoriza velocidade');
  if (lower.includes('seguro') || lower.includes('segurança')) clues.push('usuário valoriza segurança');

  const tooShort = normalized.length < 8;
  const needsClarification = tooShort || (!matchedPattern && clues.length === 0);

  return {
    raw,
    normalized,
    intent,
    confidence: tooShort ? 0.3 : confidence,
    targetLanguage,
    actionVerbs,
    clues,
    agent,
    needsClarification,
    clarification: needsClarification
      ? 'Posso detalhar? Por exemplo: "criar uma landing page em HTML e CSS", "corrigir um bug no meu JavaScript" ou "juntar HTML, CSS e JS em um Whitecode".'
      : undefined,
    suggestedPrompt: needsClarification
      ? normalized
      : `${normalized.charAt(0).toUpperCase()}${normalized.slice(1)}${
          targetLanguage !== 'auto' ? ` (foco em ${targetLanguage})` : ''
        }`,
  };
}

/** Reformula uma mensagem ambígua em uma instrução clara para os agentes. */
export function clarifyPrompt(raw: string): string {
  const analysis = analyzeIntent(raw);
  if (analysis.needsClarification) {
    return `${analysis.normalized}\n\n[Interpretação do DRAGON CODER] Intenção: ${analysis.intent}. ${analysis.clarification ?? ''}`;
  }
  return `${analysis.suggestedPrompt}\n\n[Interpretação do DRAGON CODER] Agente sugerido: ${analysis.agent}. Pistas: ${analysis.clues.join('; ') || 'nenhuma'}.`;
}
