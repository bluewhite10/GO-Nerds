import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isGeneratedPathAllowed,
  normalizeGeneratedPath,
  sanitizeGeneratedFiles,
  scanGeneratedContent,
} from './deepworksSafety';

test('normaliza caminhos válidos e converte barras do Windows', () => {
  assert.equal(normalizeGeneratedPath('src\\components\\Novo.tsx'), 'src/components/Novo.tsx');
  assert.equal(normalizeGeneratedPath('./src/utils/teste.ts'), 'src/utils/teste.ts');
  assert.equal(normalizeGeneratedPath('src//data//x.ts'), 'src/data/x.ts');
});

test('rejeita traversal, caminhos absolutos e dotfiles', () => {
  assert.equal(normalizeGeneratedPath('../fora.ts'), null);
  assert.equal(normalizeGeneratedPath('src/../server.ts'), null);
  assert.equal(normalizeGeneratedPath('/etc/passwd'), null);
  assert.equal(normalizeGeneratedPath('C:\\Windows\\x.ts'), null);
  assert.equal(normalizeGeneratedPath('src/.env'), null);
  assert.equal(normalizeGeneratedPath(''), null);
});

test('permite apenas pastas e extensões seguras', () => {
  assert.equal(isGeneratedPathAllowed('src/components/Novo.tsx'), true);
  assert.equal(isGeneratedPathAllowed('docs/guia.md'), true);
  assert.equal(isGeneratedPathAllowed('public/icone.svg'), true);
  assert.equal(isGeneratedPathAllowed('src/utils/script.exe'), false);
  assert.equal(isGeneratedPathAllowed('server/api.ts'), false);
  assert.equal(isGeneratedPathAllowed('scripts/run.ts'), false);
  assert.equal(isGeneratedPathAllowed('package.json'), false);
  assert.equal(isGeneratedPathAllowed('src/App.tsx'), false);
  assert.equal(isGeneratedPathAllowed('src/contexts/AuthContext.tsx'), false);
});

test('modo autônomo só aceita pastas generated', () => {
  assert.equal(isGeneratedPathAllowed('src/components/generated/Card.tsx', true), true);
  assert.equal(isGeneratedPathAllowed('docs/generated/nota.md', true), true);
  assert.equal(isGeneratedPathAllowed('src/components/CeuGameView.tsx', true), false);
  assert.equal(isGeneratedPathAllowed('src/App.tsx', true), false);
});

test('bloqueia segredos e código perigoso', () => {
  assert.match(scanGeneratedContent('const key = "AIzaSyA123456789012345678901234567890";') || '', /Google/);
  assert.match(scanGeneratedContent("import cp from 'node:child_process';") || '', /child_process/);
  assert.match(scanGeneratedContent('eval("2 + 2")') || '', /eval/);
  assert.match(scanGeneratedContent('// @ts-nocheck') || '', /typecheck/);
  assert.equal(scanGeneratedContent('export const soma = (a: number, b: number) => a + b;'), null);
});

test('sanitiza um conjunto válido de arquivos', () => {
  const result = sanitizeGeneratedFiles([
    {
      path: 'src/components/generated/Cartao.tsx',
      action: 'create',
      summary: 'Cartão de status',
      content: 'export function Cartao() { return <div>ok</div>; }',
    },
    {
      path: 'docs/generated/cartao.md',
      action: 'create',
      content: '# Cartão\n\nDocumentação.',
    },
  ]);
  assert.equal(result.ok, true);
  assert.equal(result.files.length, 2);
  assert.equal(result.files[0].path, 'src/components/generated/Cartao.tsx');
  assert.ok(result.files[0].bytes > 0);
});

test('rejeita duplicados, conteúdo vazio e caminhos proibidos', () => {
  const duplicated = sanitizeGeneratedFiles([
    { path: 'src/utils/a.ts', content: 'export const a = 1;' },
    { path: 'src/utils/a.ts', content: 'export const b = 2;' },
  ]);
  assert.equal(duplicated.ok, false);

  const empty = sanitizeGeneratedFiles([{ path: 'src/utils/b.ts', content: '   ' }]);
  assert.equal(empty.ok, false);

  const forbidden = sanitizeGeneratedFiles([{ path: 'src/App.tsx', content: 'export default 1;' }]);
  assert.equal(forbidden.ok, false);
});

test('aplica limites de quantidade e tamanho', () => {
  const many = sanitizeGeneratedFiles(
    Array.from({ length: 4 }, (_, index) => ({
      path: `src/utils/gerado-${index}.ts`,
      content: 'export const valor = 1;',
    })),
    { maxFiles: 2 },
  );
  assert.equal(many.ok, false);

  const big = sanitizeGeneratedFiles(
    [{ path: 'src/utils/grande.ts', content: 'x'.repeat(300) }],
    { maxFileBytes: 100 },
  );
  assert.equal(big.ok, false);
});

test('modo autônomo bloqueia arquivos existentes fora de generated', () => {
  const result = sanitizeGeneratedFiles(
    [{ path: 'src/components/CeuGameView.tsx', content: 'export const x = 1;' }],
    { selfDirected: true },
  );
  assert.equal(result.ok, false);
});
