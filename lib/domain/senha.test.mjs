// Rodar com: node --test lib/domain/senha.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { validarSenha, normalizarEmail } from './senha.ts'
test('curta', () => assert.ok(validarSenha('abc123')))
test('só letras', () => assert.ok(validarSenha('abcdefghijkl')))
test('só números', () => assert.ok(validarSenha('1234567891234')))
test('comum', () => assert.ok(validarSenha('Password123')))
test('contém usuário', () => assert.ok(validarSenha('joao.silva2026x', { username: 'joao.silva' })))
test('contém e-mail', () => assert.ok(validarSenha('maria.souza99x', { email: 'maria.souza@x.com' })))
test('boa', () => assert.equal(validarSenha('cafe-com-leite-42'), null))
test('e-mail normaliza', () => assert.deepEqual(normalizarEmail('  Joao@Ex.com '), { ok: true, email: 'joao@ex.com' }))
test('e-mail vazio é null', () => assert.deepEqual(normalizarEmail(''), { ok: true, email: null }))
test('e-mail inválido', () => assert.equal(normalizarEmail('abc').ok, false))
