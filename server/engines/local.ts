import fsp from 'node:fs/promises';
import type { DeepWorksTaskKind } from '../../src/types/deepworks';
import type { RawGeneratedFile } from '../../src/utils/deepworksSafety';
import { resolveInsideProject } from './paths';
import type { GeneratedDraft, ProviderContext } from './providerTypes';

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function words(value: string): string[] {
  return stripAccents(value)
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function toPascal(value: string): string {
  const result = words(value)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join('');
  return /^[A-Za-z]/.test(result) ? result : `DeepWorks${result}`;
}

function toCamel(value: string): string {
  const pascal = toPascal(value);
  return `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}`;
}

function toKebab(value: string): string {
  const result = words(value)
    .map((word) => word.toLowerCase())
    .join('-');
  return result || 'deepworks';
}

async function nextAvailablePath(relativePath: string, extension: string): Promise<string> {
  const withoutExtension = relativePath.slice(0, relativePath.length - extension.length);
  for (let index = 1; index <= 40; index += 1) {
    const candidate = index === 1 ? relativePath : `${withoutExtension}-${index}${extension}`;
    try {
      await fsp.access(resolveInsideProject(candidate));
    } catch {
      return candidate;
    }
  }
  return `${withoutExtension}-${Date.now().toString(36)}${extension}`;
}

function escapeForJs(value: string): string {
  return JSON.stringify(value);
}

function componentFile(title: string, pascal: string): string {
  return `import { Sparkles } from 'lucide-react';

export interface ${pascal}Props {
  title?: string;
  description?: string;
  items?: string[];
}

export function ${pascal}({
  title = ${escapeForJs(title)},
  description = 'Gerado pelo motor local DeepWorks. Edite o conteúdo conforme a necessidade do projeto.',
  items = [],
}: ${pascal}Props) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-300">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>
      {items.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default ${pascal};
`;
}

function moduleFile(title: string): string {
  return `/**
 * ${title}
 *
 * Utilitários puros gerados pelo motor local do DeepWorks.
 * Regras aplicadas: funções puras, determinísticas, nomes explícitos,
 * validação de entradas e sem dependências externas (engenharia profunda).
 */

/** Remove espaços redundantes e normaliza o texto para processamento. */
export function normalizeText(value: string): string {
  return value.replace(/\\s+/g, ' ').trim();
}

/** Conta palavras de forma determinística, mesmo com entrada vazia. */
export function countWords(value: string): number {
  const normalized = normalizeText(value);
  return normalized.length === 0 ? 0 : normalized.split(' ').length;
}

/** Trunca preservando o limite; nunca retorna um valor maior que maxLength. */
export function truncateText(value: string, maxLength: number): string {
  if (!Number.isFinite(maxLength) || maxLength < 0) {
    throw new RangeError('maxLength deve ser um número finito e não negativo.');
  }
  const limit = Math.trunc(maxLength);
  if (value.length <= limit) return value;
  return value.slice(0, limit).trimEnd();
}

/** Verifica se o texto contém conteúdo útil após normalização. */
export function hasContent(value: string): boolean {
  return normalizeText(value).length > 0;
}
`;
}

function testFile(moduleBase: string): string {
  return `import assert from 'node:assert/strict';
import test from 'node:test';
import { countWords, hasContent, normalizeText, truncateText } from './${moduleBase}';

test('normalizeText colapsa espaços e remove bordas', () => {
  assert.equal(normalizeText('  olá   mundo  '), 'olá mundo');
  assert.equal(normalizeText(''), '');
});

test('countWords lida com entrada vazia e repetida', () => {
  assert.equal(countWords('  um   dois três '), 3);
  assert.equal(countWords('   '), 0);
});

test('truncateText respeita o limite e rejeita limites inválidos', () => {
  assert.equal(truncateText('abcdef', 3), 'abc');
  assert.equal(truncateText('abc', 10), 'abc');
  assert.throws(() => truncateText('abc', -1), RangeError);
});

test('hasContent detecta texto útil', () => {
  assert.equal(hasContent('   '), false);
  assert.equal(hasContent(' ok '), true);
});
`;
}

function docsFile(title: string, taskPrompt: string): string {
  return `# ${title}

> Documento gerado automaticamente pelo motor local do DeepWorks.

## Objetivo

${taskPrompt.trim() || 'Registrar a decisão e o funcionamento da entrega.'}

## Escopo

- Manter o comportamento existente do DRAGÃO AZUL - BLUE.
- Não adicionar dependências externas.
- Preservar acessibilidade, responsividade e o padrão visual bluewhite.

## Critérios de aceite

1. O projeto compila com \`tsc --noEmit\`.
2. A suíte de testes existente continua passando.
3. A documentação está em português do Brasil, clara e objetiva.

## Próximos passos

- Revisar o conteúdo e complementar com detalhes específicos do módulo.
`;
}

function chooseKind(taskKind: DeepWorksTaskKind, prompt: string): DeepWorksTaskKind {
  if (taskKind !== 'auto') return taskKind;
  const value = stripAccents(prompt).toLowerCase();
  if (/document|readme|guia|manual/.test(value)) return 'docs';
  if (/teste|test|cobertura/.test(value)) return 'test';
  if (/componente|tela|card|painel|interface|botao/.test(value)) return 'component';
  return 'module';
}

export async function generateDraftLocally(context: ProviderContext): Promise<GeneratedDraft> {
  const { task } = context;
  const kind = chooseKind(task.kind, task.prompt);
  const pascal = toPascal(task.title);
  const camel = toCamel(task.title);
  const kebab = toKebab(task.title);
  const files: RawGeneratedFile[] = [];
  let plan = '';

  if (kind === 'component') {
    const filePath = await nextAvailablePath(
      `src/components/generated/${pascal}.tsx`,
      '.tsx',
    );
    files.push({
      path: filePath,
      action: 'create',
      summary: `Componente ${pascal} gerado a partir do título da tarefa.`,
      content: componentFile(task.title, pascal),
    });
    plan = `Componente React ${pascal} criado em ${filePath} com props tipadas e visual bluewhite.`;
  } else if (kind === 'test') {
    const modulePath = await nextAvailablePath(`src/utils/generated/${camel}.ts`, '.ts');
    const moduleBase = modulePath.slice(modulePath.lastIndexOf('/') + 1, -3);
    files.push({
      path: modulePath,
      action: 'create',
      summary: 'Módulo puro que será coberto pelo teste.',
      content: moduleFile(task.title),
    });
    files.push({
      path: await nextAvailablePath(`src/utils/generated/${moduleBase}.test.ts`, '.ts'),
      action: 'create',
      summary: 'Testes node:test para o módulo gerado.',
      content: testFile(moduleBase),
    });
    plan = `Módulo ${moduleBase} e suíte de testes criados em src/utils/generated/.`;
  } else if (kind === 'docs') {
    const filePath = await nextAvailablePath(`docs/generated/${kebab}.md`, '.md');
    files.push({
      path: filePath,
      action: 'create',
      summary: 'Documentação estruturada da tarefa.',
      content: docsFile(task.title, task.prompt),
    });
    plan = `Documentação criada em ${filePath}.`;
  } else {
    const filePath = await nextAvailablePath(`src/utils/generated/${camel}.ts`, '.ts');
    files.push({
      path: filePath,
      action: 'create',
      summary: 'Utilitários puros gerados localmente.',
      content: moduleFile(task.title),
    });
    plan = `Módulo utilitário ${camel} criado em ${filePath}.`;
  }

  return {
    provider: 'local',
    model: 'local-templates',
    plan,
    commitMessage: `DeepWorks(local): ${task.title}`.slice(0, 180),
    files,
    tokenUsage: null,
  };
}
