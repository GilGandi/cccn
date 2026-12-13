// Rodar com: node --test lib/domain/agendaCopy.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import * as r from './agendaCopy.ts'

const ev = (id, data, titulo = 'Culto', horario = '19:30') => ({ id, titulo, horario, categoriaId: null, data })
const P = (modo, extra = {}) => ({ modo, diaSemana: 4, ordem: 1, diaMes: 1, ...extra })

test('quinta fixa: todas as quintas de março/2026 viram SEMANAL e vão para as quintas de abril/2026', () => {
  const marco = ['2026-03-05', '2026-03-12', '2026-03-19', '2026-03-26'].map((d, i) => ev('e' + i, d))
  const [s, ...resto] = r.detectarSeries(marco, 2026, 3)
  assert.equal(resto.length, 0)
  assert.equal(s.padrao.modo, 'SEMANAL')
  assert.deepEqual(r.aplicarPadrao(s.padrao, 2026, 4), ['2026-04-02', '2026-04-09', '2026-04-16', '2026-04-23', '2026-04-30'])
})

test('mês com 5 quintas (jan/2026) → destino com 4 quintas (fev/2026)', () => {
  const jan = ['2026-01-01', '2026-01-08', '2026-01-15', '2026-01-22', '2026-01-29'].map((d, i) => ev('e' + i, d))
  const [s] = r.detectarSeries(jan, 2026, 1)
  assert.equal(s.padrao.modo, 'SEMANAL')
  assert.deepEqual(r.aplicarPadrao(s.padrao, 2026, 2), ['2026-02-05', '2026-02-12', '2026-02-19', '2026-02-26'])
})

test('última quarta: 25/03/2026 é a última → ULTIMA; destino abril = 29/04, maio = 27/05', () => {
  const [s] = r.detectarSeries([ev('a', '2026-03-25', 'Vigília')], 2026, 3)
  assert.equal(s.padrao.modo, 'ULTIMA')
  assert.deepEqual(r.aplicarPadrao(s.padrao, 2026, 4), ['2026-04-29'])
  assert.deepEqual(r.aplicarPadrao(s.padrao, 2026, 5), ['2026-05-27'])
})

test('última quarta em mês de 5 quartas (jul/2026 → 29) e a 4ª quarta de mês de 4 quartas também é última', () => {
  assert.equal(r.padraoDeData('2026-07-29').modo, 'ULTIMA')
  assert.equal(r.padraoDeData('2026-04-22').modo, 'NTH') // 4ª quarta, mas abril tem 5 quartas → não é a última
  assert.equal(r.padraoDeData('2026-04-29').modo, 'ULTIMA')
})

test('2ª terça: n-ésima; 5ª ocorrência inexistente no destino não gera data', () => {
  const p = r.padraoDeData('2026-03-10')
  assert.equal(p.modo, 'NTH'); assert.equal(p.ordem, 2)
  assert.deepEqual(r.aplicarPadrao(p, 2026, 4), ['2026-04-14'])
  assert.deepEqual(r.aplicarPadrao(P('NTH', { diaSemana: 3, ordem: 5 }), 2026, 2), []) // fev/2026 só tem 4 quartas
})

test('fevereiro: última sexta de fev/2026 (27) → março (27); fev/2028 bissexto tem 29 dias', () => {
  assert.deepEqual(r.aplicarPadrao(P('ULTIMA', { diaSemana: 5 }), 2026, 2), ['2026-02-27'])
  assert.deepEqual(r.aplicarPadrao(P('ULTIMA', { diaSemana: 2 }), 2028, 2), ['2028-02-29'])
  assert.equal(r.diasNoMes(2028, 2), 29); assert.equal(r.diasNoMes(2026, 2), 28)
})

test('dia fixo do mês: 31 em mês curto vira o último dia', () => {
  assert.deepEqual(r.aplicarPadrao(P('DIA_MES', { diaMes: 31 }), 2026, 2), ['2026-02-28'])
  assert.deepEqual(r.aplicarPadrao(P('DIA_MES', { diaMes: 15 }), 2026, 4), ['2026-04-15'])
})

test('série incompleta (só 1ª e 3ª quinta) não vira SEMANAL: cada evento tem seu padrão', () => {
  const s = r.detectarSeries([ev('a', '2026-03-05'), ev('b', '2026-03-19')], 2026, 3)
  assert.equal(s.length, 2)
  assert.deepEqual(s.map(x => x.padrao.modo), ['NTH', 'NTH'])
  assert.deepEqual(s.map(x => x.padrao.ordem), [1, 3])
})

test('títulos diferentes não se misturam', () => {
  const s = r.detectarSeries([ev('a', '2026-03-05', 'Jovens'), ev('b', '2026-03-05', 'Oração')], 2026, 3)
  assert.equal(s.length, 2)
})

test('conflito: mesmo título/data/horário no destino', () => {
  const ex = [{ titulo: ' culto ', data: '2026-04-02T00:00:00.000Z', horario: '19:30' }]
  assert.equal(r.ehDuplicado(ex, 'Culto', '2026-04-02', '19:30'), true)
  assert.equal(r.ehDuplicado(ex, 'Culto', '2026-04-09', '19:30'), false)
  assert.equal(r.ehDuplicado(ex, 'Culto', '2026-04-02', '20:00'), false)
})

test('descrição legível', () => {
  assert.equal(r.descreverPadrao(P('SEMANAL')), 'Toda quinta')
  assert.equal(r.descreverPadrao(P('SEMANAL', { diaSemana: 0 })), 'Todo domingo')
  assert.equal(r.descreverPadrao(P('ULTIMA', { diaSemana: 3 })), 'Última quarta do mês')
  assert.equal(r.descreverPadrao(P('NTH', { diaSemana: 0, ordem: 2 })), '2º domingo do mês')
})
