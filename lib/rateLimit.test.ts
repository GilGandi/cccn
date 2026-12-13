import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { rateLimit, isRateLimited, rateLimitHit, rateLimitReset } from './rateLimit'

let key = 0
const k = () => `teste-${++key}`
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01T00:00:00Z')) })
afterEach(() => vi.useRealTimers())

test('permite até o máximo e bloqueia depois', () => {
  const id = k()
  expect([1, 2, 3].map(() => rateLimit(id, 3, 60_000))).toEqual([true, true, true])
  expect(rateLimit(id, 3, 60_000)).toBe(false)
})

test('libera de novo quando a janela expira', () => {
  const id = k()
  rateLimit(id, 1, 1000)
  expect(rateLimit(id, 1, 1000)).toBe(false)
  vi.advanceTimersByTime(1001)
  expect(rateLimit(id, 1, 1000)).toBe(true)
})

test('chaves diferentes não se afetam', () => {
  const a = k(), b = k()
  rateLimit(a, 1, 1000)
  expect(rateLimit(a, 1, 1000)).toBe(false)
  expect(rateLimit(b, 1, 1000)).toBe(true)
})

test('isRateLimited consulta sem consumir; rateLimitHit registra; reset limpa', () => {
  const id = k()
  expect(isRateLimited(id, 2)).toBe(false)
  rateLimitHit(id, 1000)
  expect(isRateLimited(id, 2)).toBe(false)
  rateLimitHit(id, 1000)
  expect(isRateLimited(id, 2)).toBe(true)
  expect(isRateLimited(id, 2)).toBe(true)
  rateLimitReset(id)
  expect(isRateLimited(id, 2)).toBe(false)
})

test('isRateLimited volta a false depois da janela', () => {
  const id = k()
  rateLimitHit(id, 1000)
  expect(isRateLimited(id, 1)).toBe(true)
  vi.advanceTimersByTime(1001)
  expect(isRateLimited(id, 1)).toBe(false)
})
