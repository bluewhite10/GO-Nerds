import assert from 'node:assert/strict';
import test from 'node:test';
import { classify } from '../../server/engines/outonoCommander';

test('OUTONO classifica comandos de ativação', () => {
  assert.equal(classify('ative todos os motores'), 'activate');
  assert.equal(classify('ativar o daemon'), 'activate');
  assert.equal(classify('inicie os sistemas'), 'activate');
});

test('OUTONO classifica comandos de aprendizado', () => {
  assert.equal(classify('aprenda com os scripts'), 'learn');
  assert.equal(classify('aprender com dificuldades'), 'learn');
  assert.equal(classify('estude o projeto'), 'learn');
});

test('OUTONO classifica pesquisa, status e missões', () => {
  assert.equal(classify('pesquise a arquitetura'), 'research');
  assert.equal(classify('como estamos'), 'status');
  assert.equal(classify('coordenar a equipe'), 'delegate');
  assert.equal(classify('crie um utilitário de datas'), 'mission');
});
