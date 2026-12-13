// Rodar com: node --test lib/domain/hoje.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { hojeBrasiliaISO, hojeBrasilia } from './hoje.ts'
test('21h em Brasília ainda é o mesmo dia (já é o dia seguinte em UTC)', () => {
  assert.equal(hojeBrasiliaISO(new Date('2026-12-14T00:30:00Z')), '2026-12-13')
})
test('02h59 UTC ainda é o dia anterior em Brasília', () => assert.equal(hojeBrasiliaISO(new Date('2026-12-14T02:59:00Z')), '2026-12-13'))
test('03h00 UTC vira o dia em Brasília', () => assert.equal(hojeBrasiliaISO(new Date('2026-12-14T03:00:00Z')), '2026-12-14'))
test('hojeBrasilia é meia-noite UTC da data de Brasília', () =>
  assert.equal(hojeBrasilia(new Date('2026-12-13T18:00:00Z')).toISOString(), '2026-12-13T00:00:00.000Z'))
