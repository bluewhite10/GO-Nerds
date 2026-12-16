import type {
  ComposeInput,
  WhiteBlock,
  WhiteGroup,
  WhiteLanguage,
  WhiteScript,
} from '../../src/types/whitecode';

const EXTENSIONS: Record<WhiteLanguage, string> = {
  html: 'html',
  css: 'css',
  javascript: 'js',
  typescript: 'ts',
  tsx: 'tsx',
  python: 'py',
  sql: 'sql',
  json: 'json',
  markdown: 'md',
  shell: 'sh',
  text: 'txt',
};

const COMMENT: Record<WhiteLanguage, string> = {
  html: '<!--',
  css: '/*',
  javascript: '//',
  typescript: '//',
  tsx: '//',
  python: '#',
  sql: '--',
  json: '//',
  markdown: '<!--',
  shell: '#',
  text: '#',
};

const COMMENT_END: Partial<Record<WhiteLanguage, string>> = {
  html: '-->',
  css: '*/',
  markdown: '-->',
};

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeLanguage(value: string): WhiteLanguage {
  const map: Record<string, WhiteLanguage> = {
    js: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    py: 'python',
    md: 'markdown',
    sh: 'shell',
    bash: 'shell',
    txt: 'text',
  };
  const lower = value.trim().toLowerCase();
  if (lower in map) return map[lower];
  if (lower in EXTENSIONS) return lower as WhiteLanguage;
  return 'text';
}

/** Compose um grupo a partir de blocos de linguagens diferentes. */
export function composeGroup(input: ComposeInput): WhiteGroup {
  const now = new Date().toISOString();
  const blocks: WhiteBlock[] = input.blocks.map((block, index) => ({
    id: newId('blk'),
    language: normalizeLanguage(block.language),
    name: block.name.trim().slice(0, 80) || `bloco-${index + 1}`,
    content: block.content,
    enabled: block.enabled !== false,
    order: index,
  }));
  return {
    id: newId('grp'),
    name: input.name.trim().slice(0, 120) || 'Grupo sem nome',
    description: `${blocks.length} bloco(s) em ${new Set(blocks.map((b) => b.language)).size} linguagem(ns)`,
    blocks,
    createdAt: now,
    updatedAt: now,
  };
}

/** Junta vários grupos em um único script Whitecode. */
export function composeScript(name: string, groups: WhiteGroup[]): WhiteScript {
  const now = new Date().toISOString();
  const sections: string[] = [
    `# WHITECODE · ${name.trim() || 'script'}`,
    `# Gerado pelo DRAGON CODER - BLUE · ${now}`,
    '# Um script, várias linguagens, um único fluxo.',
    '',
  ];

  for (const group of groups) {
    sections.push(`# === GRUPO: ${group.name} ===`);
    const active = group.blocks.filter((block) => block.enabled).sort((a, b) => a.order - b.order);
    for (const block of active) {
      const start = COMMENT[block.language];
      const end = COMMENT_END[block.language] ?? '';
      sections.push(`${start} WHITECODE BLOCK: ${block.name} (${block.language}) ${end}`);
      sections.push(block.content.trim());
      if (end) sections.push(end);
      sections.push('');
    }
  }

  return {
    id: newId('wsc'),
    name: name.trim().slice(0, 120) || 'whitecode',
    version: 1,
    groups: groups.map((group) => ({ ...group, blocks: [...group.blocks] })),
    output: sections.join('\n'),
    createdAt: now,
    updatedAt: now,
    published: false,
  };
}

/** Concatena o conteúdo de todos os blocos ativos (modo "script puro"). */
export function flattenScript(script: WhiteScript): string {
  const lines: string[] = [];
  for (const group of script.groups) {
    for (const block of group.blocks.filter((item) => item.enabled)) {
      lines.push(block.content.trim());
      lines.push('');
    }
  }
  return lines.join('\n');
}

/** Detecta linguisticas a partir de um texto livre (para o modo conversacional). */
export function detectLanguages(text: string): WhiteLanguage[] {
  const found = new Set<WhiteLanguage>();
  const patterns: Array<[WhiteLanguage, RegExp]> = [
    ['html', /<\/?[a-z]+[\s>]/i],
    ['css', /[.#][\w-]+\s*\{|\b(color|margin|padding|flex|display)\s*:/],
    ['typescript', /\b(interface|type|const|function|export|import)\b.*[:;]/],
    ['javascript', /\b(function|const|let|var|=>|console\.log)\b/],
    ['python', /\b(def |import |from .+ import|print\()/],
    ['sql', /\b(SELECT|INSERT|CREATE TABLE|FROM|WHERE)\b/i],
    ['json', /^\s*[{[].*[:].*[}\]]/m],
    ['shell', /\b(npm |bun |git |cd |curl |sudo )/],
  ];
  for (const [language, pattern] of patterns) {
    if (pattern.test(text)) found.add(language);
  }
  return Array.from(found);
}

export const WHITE_LANGUAGES: WhiteLanguage[] = Object.keys(EXTENSIONS) as WhiteLanguage[];
