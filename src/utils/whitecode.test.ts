import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeIntent, clarifyPrompt } from '../../server/engines/intentEngine';
import {
  composeGroup,
  composeScript,
  detectLanguages,
  flattenScript,
  WHITE_LANGUAGES,
} from '../../server/engines/whitecodeEngine';

test('interpreta intenção de corrigir bug e escolhe o Shield', () => {
  const analysis = analyzeIntent('meu javascript tá com um bug, não funciona');
  assert.equal(analysis.intent, 'fix');
  assert.equal(analysis.agent, 'shield');
  assert.ok(analysis.clues.length > 0);
  assert.ok(!analysis.needsClarification);
});

test('interpreta criação e detecta linguagem alvo', () => {
  const analysis = analyzeIntent('crie uma landing page em HTML e CSS bonita');
  assert.equal(analysis.intent, 'create');
  assert.equal(analysis.agent, 'core');
  assert.equal(analysis.targetLanguage, 'html');
  assert.ok(analysis.clues.some((clue) => clue.includes('estética')));
});

test('pede esclarecimento para mensagem ambígua', () => {
  const analysis = analyzeIntent('faz ali');
  assert.equal(analysis.needsClarification, true);
  assert.match(analysis.clarification ?? '', /Por exemplo/);
  assert.match(clarifyPrompt('faz ali'), /Interpretação do DRAGON CODER/);
});

test('detecta várias linguagens em um texto', () => {
  const found = detectLanguages('SELECT * FROM users; const x = 1; <div>olá</div>');
  assert.ok(found.includes('sql'));
  assert.ok(found.includes('javascript'));
  assert.ok(found.includes('html'));
});

test('compõe Whitecode com grupos multi-linguagem', () => {
  const group = composeGroup({
    name: 'Landing',
    blocks: [
      { language: 'html', name: 'index', content: '<h1>Olá</h1>' },
      { language: 'css', name: 'estilo', content: 'h1 { color: blue; }' },
      { language: 'javascript', name: 'interacao', content: 'console.log(1);' },
    ],
  });
  assert.equal(group.blocks.length, 3);
  assert.equal(group.blocks[2].language, 'javascript');

  const script = composeScript('Meu site', [group]);
  assert.match(script.output, /WHITECODE · Meu site/);
  assert.match(script.output, /WHITECODE BLOCK: index \(html\)/);
  assert.match(script.output, /<h1>Olá<\/h1>/);
  assert.equal(script.version, 1);

  const flat = flattenScript(script);
  assert.match(flat, /<h1>Olá<\/h1>/);
  assert.match(flat, /console\.log\(1\)/);
});

test('Whitelanguages inclui as principais linguagens', () => {
  for (const language of ['html', 'css', 'javascript', 'typescript', 'python', 'sql', 'json'] as const) {
    assert.ok(WHITE_LANGUAGES.includes(language));
  }
});
