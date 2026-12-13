import { describe, test, expect, vi } from 'vitest'
import { isValidVideoUrl, isValidInstagramPostUrl, isValidPlaylistUrl, isValidMediaUrl, isValidMapsUrl, isValidSocialUrl } from './validators'
import { textoHorario, mesmoDia } from './domain/agendaFim'
import { validarSenha, normalizarEmail, SENHA_MIN, SENHA_MAX } from './domain/senha'

test('validadores de URL tratam texto que não é URL como inválido', () => {
  for (const fn of [isValidVideoUrl, isValidInstagramPostUrl, isValidPlaylistUrl, isValidMediaUrl, isValidMapsUrl])
    expect(fn('isso não é url')).toBe(false)
  expect(isValidSocialUrl('isso não é url', 'tiktok')).toBe(false)
})

test('textoHorario e mesmoDia', () => {
  expect(textoHorario('19:00')).toBe('19:00')
  expect(textoHorario('19:00', '21:00')).toBe('19:00 – 21:00')
  expect(mesmoDia('2026-03-01T00:00:00Z', new Date('2026-03-01T23:00:00Z'))).toBe(true)
  expect(mesmoDia('2026-03-01', '2026-03-02')).toBe(false)
})

describe('senha: casos de borda', () => {
  test('tipo, tamanho, caracteres repetidos, comuns, e-mail', () => {
    expect(validarSenha(123)).toBe('Senha inválida.')
    expect(validarSenha('a1' + 'x'.repeat(SENHA_MIN - 3))).toMatch(/mínimo/)
    expect(validarSenha('a1' + 'x'.repeat(SENHA_MAX))).toMatch(/máximo/)
    expect(validarSenha('abcdefghijkl')).toMatch(/letras e números/)
    expect(validarSenha('111111111111')).toMatch(/letras e números/)
    expect(validarSenha('aaaaaaaaaaaa')).toMatch(/letras e números/)
    expect(validarSenha('Senha12345')).toMatch(/comum/)
    expect(validarSenha('MariaSilva2026x', { email: 'mariasilva@x.com' })).toMatch(/e-mail/)
    expect(validarSenha('Culto2026Domingo', { username: 'ab', email: null })).toBeNull()
  })
  test('e-mail: tipos e tamanho', () => {
    expect(normalizarEmail(5)).toEqual({ ok: false, error: 'E-mail inválido.' })
    expect(normalizarEmail('a'.repeat(200) + '@x.com')).toEqual({ ok: false, error: 'E-mail inválido.' })
    expect(normalizarEmail(undefined)).toEqual({ ok: true, email: null })
    expect(normalizarEmail('')).toEqual({ ok: true, email: null })
  })
})

test('rateLimit: a limpeza periódica remove entradas vencidas', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  delete (globalThis as any).__rateLimitCleanup
  vi.resetModules()
  const rl = await import('./rateLimit')
  rl.rateLimit('limpar', 1, 1000)
  expect(rl.rateLimit('limpar', 1, 1000)).toBe(false)
  vi.advanceTimersByTime(5 * 60 * 1000 + 10)
  expect(rl.rateLimit('limpar', 1, 1000)).toBe(true)
  clearInterval((globalThis as any).__rateLimitCleanup)
  vi.useRealTimers()
})
