import { describe, test, expect, vi, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { enviarEmail } from './mail'
import { apiError } from './apiError'
import { parseJson } from './parseJson'
import { isFontKey, FONT_OPTIONS } from './font-options'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('enviarEmail', () => {
  test('sem chaves configuradas não envia', async () => {
    vi.stubEnv('RESEND_API_KEY', ''); vi.stubEnv('MAIL_FROM', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const f = vi.fn(); vi.stubGlobal('fetch', f)
    expect(await enviarEmail('a@b.com', 'x', '<p>x</p>', 'x')).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })
  test('envia pela API do Resend', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('MAIL_FROM', 'CCCN <n@x.com>')
    const f = vi.fn(async () => new Response('{}', { status: 200 })); vi.stubGlobal('fetch', f)
    expect(await enviarEmail('a@b.com', 'Assunto', '<p>oi</p>', 'oi')).toBe(true)
    const [url, init] = f.mock.calls[0] as any
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers.Authorization).toBe('Bearer k')
    expect(JSON.parse(init.body)).toEqual({ from: 'CCCN <n@x.com>', to: ['a@b.com'], subject: 'Assunto', html: '<p>oi</p>', text: 'oi' })
  })
  test('falha da API ou da rede devolve false', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('MAIL_FROM', 'f')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    expect(await enviarEmail('a@b.com', 'x', 'x', 'x')).toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('rede') }))
    expect(await enviarEmail('a@b.com', 'x', 'x', 'x')).toBe(false)
  })
})

describe('apiError', () => {
  test('devolve 500 genérico sem vazar detalhes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = apiError({ message: 'senha do banco: 123', code: 'P1', meta: { a: 1 } }, 'ctx')
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('senha')
    expect(log).toHaveBeenCalledWith('[ctx]', 'senha do banco: 123', 'P1', '{"a":1}')
    apiError(undefined, 'x')
    expect(log).toHaveBeenLastCalledWith('[x]', 'Erro desconhecido', null, null)
  })
})

describe('parseJson', () => {
  const post = (body: string, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
    new NextRequest('http://localhost/x', { method: 'POST', body, headers })

  test('aceita objeto JSON', async () => {
    expect(await parseJson(post('{"a":1}'))).toEqual({ ok: true, data: { a: 1 } })
    expect(await parseJson(post('{"a":1}', { 'content-type': 'Application/JSON; charset=utf-8' }))).toEqual({ ok: true, data: { a: 1 } })
  })
  test.each([
    ['content-type errado', () => post('{}', { 'content-type': 'text/plain' }), 400],
    ['text/plain disfarçado (CSRF)', () => post('{}', { 'content-type': 'text/plain; x=application/json' }), 400],
    ['JSON inválido', () => post('{'), 400],
    ['array', () => post('[1]'), 400],
    ['null', () => post('null'), 400],
    ['número', () => post('5'), 400],
    ['content-length grande', () => post('{}', { 'content-type': 'application/json', 'content-length': '999999' }), 413],
    ['corpo grande', () => post(JSON.stringify({ a: 'x'.repeat(101 * 1024) })), 413],
  ])('recusa %s', async (_n, mk, status) => {
    const r = await parseJson(mk())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response.status).toBe(status)
  })
})

test('font-options', () => {
  expect(isFontKey('playfair')).toBe(true)
  expect(isFontKey('comic')).toBe(false)
  expect(isFontKey(undefined)).toBe(false)
  expect(FONT_OPTIONS.map(f => f.key)).toContain('default')
})
