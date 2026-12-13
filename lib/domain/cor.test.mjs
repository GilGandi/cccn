// Rodar com: node --test lib/domain/cor.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { corLegivel, contraste, textoSobre } from './cor.ts'
test('azul escuro fica legível', () => {
  assert.ok(contraste('#1e3a8a', '#0a0a0a') < 7)
  assert.ok(contraste(corLegivel('#1e3a8a'), '#0a0a0a') >= 7)
})
test('cor já clara não muda', () => assert.equal(corLegivel('#c8b99a'), '#c8b99a'))
test('valor inválido não quebra', () => assert.equal(corLegivel('azul'), 'azul'))
test('texto sobre fundo escuro é branco, sobre claro é preto', () => {
  assert.equal(textoSobre('#1e3a8a'), '#ffffff')
  assert.equal(textoSobre('#f5e6b0'), '#0a0a0a')
})
