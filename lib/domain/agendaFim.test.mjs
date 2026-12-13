// Rodar com: node --test lib/domain/agendaFim.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { validarFim } from './agendaFim.ts'
const d = new Date('2026-06-05')
test('sem fim: igual a hoje', () => assert.deepEqual(validarFim(d, '19:00', undefined, ''), { ok: true, dias: null, horarioFim: null }))
test('data final em dias', () => assert.equal(validarFim(d, '19:00', '2026-06-07', '').dias, 2))
test('data final anterior é erro', () => assert.equal(validarFim(d, '19:00', '2026-06-04', '').ok, false))
test('hora final antes da inicial no mesmo dia é erro', () => assert.equal(validarFim(d, '19:00', '', '18:00').ok, false))
test('hora final menor em outro dia é ok', () => assert.equal(validarFim(d, '19:00', '2026-06-06', '02:00').ok, true))
