import type { CodeDiagnostic, CodeSymbolItem } from '../types/koda';

export function extractCodeSymbols(content: string, language: string): CodeSymbolItem[] {
  const lines = content.split('\n');
  const symbols: CodeSymbolItem[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;

    if (language === 'Markdown') {
      const mdMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (mdMatch) {
        symbols.push({
          name: mdMatch[2].trim(),
          kind: 'heading',
          line: lineNumber,
        });
      }
      continue;
    }

    const fnMatch = line.match(
      /^\s*(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)/,
    );
    if (fnMatch) {
      symbols.push({ name: fnMatch[1], kind: 'function', line: lineNumber });
      continue;
    }

    const interfaceMatch = line.match(/^\s*(?:export\s+)?interface\s+([a-zA-Z0-9_$]+)/);
    if (interfaceMatch) {
      symbols.push({ name: interfaceMatch[1], kind: 'interface', line: lineNumber });
      continue;
    }

    const typeMatch = line.match(/^\s*(?:export\s+)?type\s+([a-zA-Z0-9_$]+)/);
    if (typeMatch) {
      symbols.push({ name: typeMatch[1], kind: 'type', line: lineNumber });
      continue;
    }

    const classMatch = line.match(/^\s*(?:export\s+)?class\s+([a-zA-Z0-9_$]+)/);
    if (classMatch) {
      symbols.push({ name: classMatch[1], kind: 'class', line: lineNumber });
      continue;
    }

    const constFnMatch = line.match(
      /^\s*export\s+const\s+([a-zA-Z0-9_$]+)\s*=/,
    );
    if (constFnMatch) {
      symbols.push({ name: constFnMatch[1], kind: 'const', line: lineNumber });
    }
  }

  return symbols;
}

type ScanState =
  | 'code'
  | 'single'
  | 'double'
  | 'template'
  | 'regex'
  | 'line-comment'
  | 'block-comment';

/**
 * Scans the whole source as one stream so delimiters inside multi-line strings,
 * template literals, regex literals and comments never produce false errors.
 */
function scanDelimiters(content: string): Array<{ char: string; line: number }> {
  const stack: Array<{ char: string; line: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

  let state: ScanState = 'code';
  let line = 1;
  let escaped = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    const next = i + 1 < content.length ? content[i + 1] : '';

    if (ch === '\n') {
      line += 1;
      if (state === 'line-comment') state = 'code';
      escaped = false;
      continue;
    }

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === '\\' && state !== 'line-comment' && state !== 'block-comment') {
      escaped = true;
      continue;
    }

    switch (state) {
      case 'code':
        if (ch === '/' && next === '/') {
          state = 'line-comment';
          i += 1;
        } else if (ch === '/' && next === '*') {
          state = 'block-comment';
          i += 1;
        } else if (ch === '/') {
          const previousChar = i > 0 ? content[i - 1].trim() : '';
          const regexContext =
            previousChar === '' || '([{=,:!?&|;+-*%~^<>\n'.includes(previousChar);
          if (regexContext) state = 'regex';
        } else if (ch === "'") {
          state = 'single';
        } else if (ch === '"') {
          state = 'double';
        } else if (ch === '`') {
          state = 'template';
        } else if (ch === '}' && stack[stack.length - 1]?.char === 'TEMPLATE_EXPR') {
          stack.pop();
          state = 'template';
        } else if (pairs[ch]) {
          stack.push({ char: ch, line });
        } else if (closers[ch]) {
          const last = stack[stack.length - 1];
          if (last && last.char === closers[ch]) {
            stack.pop();
          } else {
            stack.push({ char: `UNEXPECTED:${ch}`, line });
          }
        }
        break;

      case 'single':
        if (ch === "'") state = 'code';
        break;

      case 'double':
        if (ch === '"') state = 'code';
        break;

      case 'template':
        if (ch === '`') {
          state = 'code';
        } else if (ch === '$' && next === '{') {
          stack.push({ char: 'TEMPLATE_EXPR', line });
          state = 'code';
          i += 1;
        }
        break;

      case 'regex':
        if (ch === '/') state = 'code';
        else if (ch === '[') state = 'regex';
        break;

      case 'block-comment':
        if (ch === '*' && next === '/') {
          state = 'code';
          i += 1;
        }
        break;

      case 'line-comment':
        break;
    }
  }

  return stack;
}

export function runStaticDiagnostics(
  content: string,
  language: string,
): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  const lines = content.split('\n');

  if (language === 'JSON') {
    try {
      JSON.parse(content);
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        line: 1,
        message: err instanceof Error ? `JSON inválido: ${err.message}` : 'JSON inválido.',
      });
    }
    return diagnostics;
  }

  if (language === 'Markdown') {
    if (content.trim().length === 0) {
      diagnostics.push({
        severity: 'warning',
        line: 1,
        message: 'Documento Markdown vazio.',
      });
    }
    return diagnostics;
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNum = i + 1;
    if (/\bany\b/.test(line) && (language === 'TypeScript' || language === 'TSX')) {
      diagnostics.push({
        severity: 'warning',
        line: lineNum,
        message: 'Uso de tipo "any" detectado; prefira tipagem explícita.',
      });
    }
    if (/\bconsole\.log\s*\(/.test(line)) {
      diagnostics.push({
        severity: 'info',
        line: lineNum,
        message: 'Chamada console.log presente neste trecho.',
      });
    }
  }

  const unmatched = scanDelimiters(content);
  for (const item of unmatched.slice(0, 6)) {
    if (item.char.startsWith('UNEXPECTED:')) {
      diagnostics.push({
        severity: 'error',
        line: item.line,
        message: `Delimitador "${item.char.slice(11)}" inesperado sem abertura correspondente.`,
      });
    } else {
      diagnostics.push({
        severity: 'error',
        line: item.line,
        message: `Bloco "${item.char}" aberto aqui não foi fechado.`,
      });
    }
  }

  return diagnostics;
}
