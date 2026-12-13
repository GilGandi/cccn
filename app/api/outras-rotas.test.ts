import { describe, test, expect, vi, afterEach } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'

const next = vi.hoisted(() => ({ revalidateTag: vi.fn() }))
const webpush = vi.hoisted(() => ({ default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() } }))
vi.mock('next/cache', () => ({ revalidateTag: next.revalidateTag, unstable_cache: (fn: unknown) => fn }))
vi.mock('web-push', () => webpush)

import { GET as FONT_GET, POST as FONT_POST } from './admin/font/route'
import { GET as VERSICULO } from './versiculo/route'
import { GET as ICS } from './agenda.ics/route'
import { GET as HF_LISTA, POST as HF_UPLOAD } from './historia-fotos/route'
import { PATCH as HF_PATCH, DELETE as HF_DELETE } from './historia-fotos/[id]/route'
import { GET as HF_IMAGEM } from './historia-fotos/[id]/imagem/route'
import { POST as SUBSCRIBE, DELETE as UNSUBSCRIBE } from './push/subscribe/route'
import { POST as SEND } from './push/send/route'
import { GET as CRON } from './push/cron/route'
import { GET as GC_LISTA, POST as GC_POST } from './galeria-categorias/route'
import { PUT as GC_PUT, DELETE as GC_DELETE } from './galeria-categorias/[id]/route'

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })
const ipN = (() => { let n = 0; return () => ({ 'x-forwarded-for': `30.0.0.${++n}` }) })()

describe('/api/admin/font', () => {
  test('só administradores', async () => {
    expect((await FONT_GET(req('/f'))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await FONT_POST(req('/f', { body: { fontKey: 'sfpro' } }))).status).toBe(403)
  })
  test('GET devolve a fonte salva ou o padrão', async () => {
    loginAs('ADMIN')
    prisma.siteSettings.findUnique.mockResolvedValueOnce({ fontKey: 'sfpro' })
    expect(await json(await FONT_GET(req('/f')))).toEqual({ fontKey: 'sfpro' })
    prisma.siteSettings.findUnique.mockResolvedValueOnce({ fontKey: 'inexistente' })
    expect(await json(await FONT_GET(req('/f')))).toEqual({ fontKey: 'default' })
    prisma.siteSettings.findUnique.mockResolvedValueOnce(null)
    expect(await json(await FONT_GET(req('/f')))).toEqual({ fontKey: 'default' })
  })
  test('POST valida, grava e invalida o cache', async () => {
    loginAs('ADMIN')
    expect((await FONT_POST(req('/f', { body: { fontKey: 'comic' } }))).status).toBe(400)
    expect((await FONT_POST(req('/f', { method: 'POST', raw: 'x' }))).status).toBe(400)
    expect(await json(await FONT_POST(req('/f', { body: { fontKey: 'helvetica' } })))).toEqual({ ok: true })
    expect(prisma.siteSettings.upsert.mock.calls[0][0].update).toEqual({ fontKey: 'helvetica' })
    expect(next.revalidateTag).toHaveBeenCalledWith('site-settings', { expire: 0 })
  })
})

describe('/api/versiculo', () => {
  test('devolve um versículo e limita 60 requisições por minuto por IP', async () => {
    const h = ipN()
    const r = await VERSICULO(req('/v', { headers: h }))
    expect(await json(r)).toEqual({ texto: expect.any(String), referencia: expect.any(String) })
    expect(r.headers.get('cache-control')).toContain('s-maxage=3600')
    for (let i = 0; i < 59; i++) await VERSICULO(req('/v', { headers: h }))
    expect((await VERSICULO(req('/v', { headers: h }))).status).toBe(429)
  })
})

describe('/api/agenda.ics', () => {
  test('gera o calendário com horário de Brasília convertido para UTC', async () => {
    prisma.evento.findMany.mockResolvedValue([
      { id: 'e1', titulo: 'Culto; de, Domingo', descricao: '<p>Linha 1</p><p>Linha 2</p>', data: new Date('2026-03-01T00:00:00Z'), horario: '19h30', dataFim: null, horarioFim: null, categoria: { nome: 'Culto' } },
      { id: 'e2', titulo: 'Retiro', descricao: null, data: new Date('2026-03-01T00:00:00Z'), horario: '8:00', dataFim: new Date('2026-03-03T00:00:00Z'), horarioFim: '12:00', categoria: null },
      { id: 'e3', titulo: 'Fim antes do início', descricao: null, data: new Date('2026-03-01T00:00:00Z'), horario: '20:00', dataFim: null, horarioFim: '10:00', categoria: null },
      { id: 'e4', titulo: 'Sem hora', descricao: null, data: new Date('2026-03-01T00:00:00Z'), horario: 'a definir', dataFim: null, horarioFim: null, categoria: null },
    ])
    const res = await ICS(req('/a.ics', { headers: ipN() }))
    expect(res.headers.get('content-type')).toContain('text/calendar')
    const ics = await res.text()
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(ics).toContain('UID:e1@cccn')
    expect(ics).toContain('DTSTART:20260301T223000Z')
    expect(ics).toContain('DTEND:20260302T003000Z')
    expect(ics).toContain('SUMMARY:Culto\\; de\\, Domingo')
    expect(ics).toContain('DESCRIPTION:Linha 1\\nLinha 2')
    expect(ics).toContain('CATEGORIES:Culto')
    expect(ics).toContain('DTSTART:20260301T110000Z')
    expect(ics).toContain('DTEND:20260303T150000Z')
    expect(ics).toContain('DTSTART:20260301T230000Z')
    expect(ics).toContain('DTEND:20260302T010000Z')
    expect(ics).toContain('DTSTART:20260301T030000Z')
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(4)
  })
  test('limita 30 requisições por IP', async () => {
    prisma.evento.findMany.mockResolvedValue([])
    const h = ipN()
    for (let i = 0; i < 30; i++) await ICS(req('/a.ics', { headers: h }))
    expect((await ICS(req('/a.ics', { headers: h }))).status).toBe(429)
  })
})

describe('/api/historia-fotos', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])
  const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), Buffer.from([0])])
  const upload = (file?: Blob | string) => {
    const fd = new FormData()
    if (typeof file === 'string') fd.set('file', file)
    else if (file) fd.set('file', file, 'a.bin')
    return new (require('next/server').NextRequest)('http://localhost/x', { method: 'POST', body: fd })
  }

  test('GET lista as fotos', async () => {
    prisma.historiaFoto.findMany.mockResolvedValue([{ id: 1 }])
    expect(await json(await HF_LISTA())).toEqual([{ id: 1 }])
  })
  test('POST exige permissão galeria', async () => {
    expect((await HF_UPLOAD(upload(new Blob([PNG])))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await HF_UPLOAD(upload(new Blob([PNG])))).status).toBe(403)
  })
  test('POST reconhece JPG, PNG e WebP pelo conteúdo e grava na próxima ordem', async () => {
    loginAs('ADMIN')
    prisma.historiaFoto.count.mockResolvedValue(1)
    prisma.historiaFoto.aggregate.mockResolvedValue({ _max: { ordem: 4 } })
    prisma.historiaFoto.create.mockImplementation(async ({ data }: any) => ({ id: 'n', ordem: data.ordem, mime: data.mime }))
    expect(await json(await HF_UPLOAD(upload(new Blob([JPG]))))).toMatchObject({ mime: 'image/jpeg', ordem: 5 })
    expect(await json(await HF_UPLOAD(upload(new Blob([PNG]))))).toMatchObject({ mime: 'image/png' })
    expect(await json(await HF_UPLOAD(upload(new Blob([WEBP]))))).toMatchObject({ mime: 'image/webp' })
  })
  test('POST rejeita arquivo ausente, texto, formato inválido e grande demais', async () => {
    loginAs('ADMIN')
    expect((await HF_UPLOAD(upload())).status).toBe(400)
    expect((await HF_UPLOAD(upload('texto'))).status).toBe(400)
    expect((await json(await HF_UPLOAD(upload(new Blob([Buffer.from('GIF89a....')])))) ).error).toContain('JPG')
    expect((await HF_UPLOAD(upload(new Blob([Buffer.alloc(3 * 1024 * 1024 + 1)])))).status).toBe(413)
    // Content-Length enorme é recusado antes de ler o corpo
    expect((await HF_UPLOAD(new (require('next/server').NextRequest)('http://localhost/x', { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(50 * 1024 * 1024) } }))).status).toBe(413)
    expect((await HF_UPLOAD(new (require('next/server').NextRequest)('http://localhost/x', { method: 'POST', body: 'x', headers: { 'content-type': 'multipart/form-data; boundary=x' } }))).status).toBe(400)
  })
  test('POST respeita o limite de 40 fotos', async () => {
    loginAs('ADMIN')
    prisma.historiaFoto.count.mockResolvedValue(40)
    expect((await HF_UPLOAD(upload(new Blob([PNG])))).status).toBe(400)
  })
  test('PATCH atualiza legenda/ano/ordem; 404; DELETE', async () => {
    const patch = (body: unknown, id = ID) => HF_PATCH(req('/h', { method: 'PATCH', body }), params({ id }))
    expect((await patch({})).status).toBe(401)
    loginAs('ADMIN')
    expect((await patch({}, 'x')).status).toBe(400)
    prisma.historiaFoto.update.mockResolvedValueOnce({ id: ID })
    await patch({ legenda: ' L ', ano: '', ordem: 2.5 })
    expect(prisma.historiaFoto.update.mock.calls[0][0].data).toEqual({ legenda: 'L', ano: null, ordem: 2 })
    prisma.historiaFoto.update.mockRejectedValueOnce(new Error('x'))
    expect((await patch({ legenda: 'a' })).status).toBe(404)
    const del = (id = ID) => HF_DELETE(req('/h', { method: 'DELETE' }), params({ id }))
    expect((await del('x')).status).toBe(400)
    prisma.historiaFoto.delete.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({})
    expect((await del()).status).toBe(404)
    expect((await del()).status).toBe(200)
    loginAs(null)
    expect((await del()).status).toBe(401)
  })
  test('imagem: 404, 304 por ETag e bytes com cache longo', async () => {
    expect((await HF_IMAGEM(req('/i'), params({ id: 'x' }))).status).toBe(404)
    const r304 = await HF_IMAGEM(req('/i', { headers: { 'if-none-match': `"hf-${ID}"` } }), params({ id: ID }))
    expect(r304.status).toBe(304)
    expect(prisma.historiaFoto.findUnique).not.toHaveBeenCalled()
    prisma.historiaFoto.findUnique.mockResolvedValueOnce(null)
    expect((await HF_IMAGEM(req('/i'), params({ id: ID }))).status).toBe(404)
    prisma.historiaFoto.findUnique.mockResolvedValueOnce({ mime: 'image/png', dados: Buffer.from([1, 2, 3]) })
    const ok = await HF_IMAGEM(req('/i'), params({ id: ID }))
    expect(ok.headers.get('content-type')).toBe('image/png')
    expect(ok.headers.get('x-content-type-options')).toBe('nosniff')
    expect([...new Uint8Array(await ok.arrayBuffer())]).toEqual([1, 2, 3])
  })
})

describe('/api/push/subscribe', () => {
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'k', auth: 'a' } }
  const go = (body: unknown, h = ipN()) => SUBSCRIBE(req('/p', { body, headers: h }))

  test('salva inscrição de serviços de push conhecidos', async () => {
    prisma.pushSubscription.count.mockResolvedValue(0)
    expect(await json(await go(sub))).toEqual({ ok: true })
    expect(prisma.pushSubscription.upsert.mock.calls[0][0].where).toEqual({ endpoint: sub.endpoint })
    for (const host of ['updates.push.services.mozilla.com', 'wns2.notify.windows.com', 'web.push.apple.com'])
      expect((await go({ ...sub, endpoint: `https://${host}/x` })).status).toBe(200)
  })
  test.each([
    [{ ...sub, endpoint: 'https://evil.com/x' }],
    [{ ...sub, endpoint: 'http://fcm.googleapis.com/x' }],
    [{ ...sub, endpoint: 'https://fcm.googleapis.com:8443/x' }],
    [{ ...sub, endpoint: 'https://u@fcm.googleapis.com/x' }],
    [{ ...sub, endpoint: 5 }],
    [{ endpoint: sub.endpoint }],
    [{ ...sub, keys: { p256dh: 'k'.repeat(201), auth: 'a' } }],
    [{ ...sub, endpoint: 'https://fcm.googleapis.com/' + 'a'.repeat(500) }],
  ])('recusa subscription inválida %#', async body => {
    expect((await go(body)).status).toBe(400)
    expect(prisma.pushSubscription.upsert).not.toHaveBeenCalled()
  })
  test('JSON inválido, limite global e rate limit', async () => {
    expect((await SUBSCRIBE(req('/p', { method: 'POST', raw: 'x', headers: ipN() }))).status).toBe(400)
    prisma.pushSubscription.count.mockResolvedValue(5000)
    expect((await go(sub)).status).toBe(503)
    const h = ipN()
    for (let i = 0; i < 5; i++) await go(sub, h)
    expect((await go(sub, h)).status).toBe(429)
  })
  test('DELETE remove pelo endpoint', async () => {
    expect((await UNSUBSCRIBE(req('/p', { method: 'DELETE', body: { endpoint: 'e' }, headers: ipN() }))).status).toBe(200)
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({ where: { endpoint: 'e' } })
    expect((await UNSUBSCRIBE(req('/p', { method: 'DELETE', body: {}, headers: ipN() }))).status).toBe(400)
    expect((await UNSUBSCRIBE(req('/p', { method: 'DELETE', raw: 'x', headers: ipN() }))).status).toBe(400)
    const h = ipN()
    for (let i = 0; i < 10; i++) await UNSUBSCRIBE(req('/p', { method: 'DELETE', body: { endpoint: 'e' }, headers: h }))
    expect((await UNSUBSCRIBE(req('/p', { method: 'DELETE', body: { endpoint: 'e' }, headers: h }))).status).toBe(429)
  })
})

describe('/api/push/send', () => {
  const go = (body: unknown) => SEND(req('/p', { body }))
  test('só administradores', async () => {
    expect((await go({})).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await go({})).status).toBe(403)
  })
  test.each([
    [{ titulo: 'a' }, 'obrigatórios'],
    [{ titulo: 1, corpo: 2 }, 'Tipos'],
    [{ titulo: 'a'.repeat(101), corpo: 'b' }, 'longo'],
    [{ titulo: 'a', corpo: 'b'.repeat(501) }, 'longo'],
    [{ titulo: 'a', corpo: 'b', url: 'https://evil.com' }, 'relativo'],
    [{ titulo: 'a', corpo: 'b', url: '//evil.com' }, 'relativo'],
    [{ titulo: 'a', corpo: 'b', url: '/\\evil.com' }, 'relativo'],
  ])('valida %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await go(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
  test('envia a todos, conta falhas e remove inscrições expiradas (410/404)', async () => {
    loginAs('ADMIN')
    prisma.pushSubscription.findMany.mockResolvedValue([1, 2, 3].map(i => ({ endpoint: `e${i}`, p256dh: 'p', auth: 'a' })))
    webpush.default.sendNotification
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ statusCode: 410 })
      .mockRejectedValueOnce({ statusCode: 500 })
    expect(await json(await go({ titulo: 'Aviso', corpo: 'Culto hoje' }))).toEqual({ enviados: 1, falhas: 2, total: 3 })
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledTimes(1)
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({ where: { endpoint: 'e2' } })
    expect(JSON.parse(webpush.default.sendNotification.mock.calls[0][1])).toEqual({ titulo: 'Aviso', corpo: 'Culto hoje', url: '/agenda' })
  })
})

describe('/api/push/cron', () => {
  const call = (auth?: string, h = ipN()) => CRON(req('/c', { headers: { ...h, ...(auth ? { authorization: auth } : {}) } }))
  const subs = [{ endpoint: 'e1', p256dh: 'p', auth: 'a' }]

  test('fechada sem CRON_SECRET ou com segredo errado', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await call('Bearer undefined')).status).toBe(401)
    vi.stubEnv('CRON_SECRET', 'segredo')
    expect((await call()).status).toBe(401)
    expect((await call('Bearer outro')).status).toBe(401)
  })
  test('rate limit', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    const h = ipN()
    for (let i = 0; i < 10; i++) await call('Bearer x', h)
    expect((await call('Bearer segredo', h)).status).toBe(429)
  })
  test('sem inscritos não envia nada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    prisma.evento.findMany.mockResolvedValue([])
    prisma.pushSubscription.findMany.mockResolvedValue([])
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 0 })
  })
  test('avisa de um evento de noite às 12h30 de Brasília e não repete', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-03-01T15:45:00Z'))
    prisma.evento.findMany.mockResolvedValue([{ id: 'e1', titulo: 'Culto', horario: '19:00', data: new Date('2026-03-01T00:00:00Z') }])
    prisma.pushSubscription.findMany.mockResolvedValue(subs)
    prisma.config.findUnique.mockResolvedValueOnce(null)
    prisma.config.create.mockResolvedValue({})
    prisma.config.deleteMany.mockResolvedValue({})
    webpush.default.sendNotification.mockResolvedValue({})
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 1 })
    expect(JSON.parse(webpush.default.sendNotification.mock.calls[0][1])).toMatchObject({ titulo: 'Culto', url: '/agenda' })
    expect(JSON.parse(webpush.default.sendNotification.mock.calls[0][1]).corpo).toMatch(/^Hoje, 19:00/)
    prisma.config.findUnique.mockResolvedValueOnce({ id: 'ja' })
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 0 })
  })
  test('fora da janela de envio não avisa', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-03-01T10:00:00Z'))
    prisma.evento.findMany.mockResolvedValue([{ id: 'e1', titulo: 'Culto', horario: '19:00', data: new Date('2026-03-01T00:00:00Z') }])
    prisma.pushSubscription.findMany.mockResolvedValue(subs)
    prisma.config.deleteMany.mockResolvedValue({})
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 0 })
    expect(webpush.default.sendNotification).not.toHaveBeenCalled()
  })
  test.each([
    ['manhã (8h)', '10:00', '2026-03-01T11:30:00Z', 'Hoje'],
    ['madrugada: aviso na véspera', '06:00', '2026-02-28T23:30:00Z', 'Amanhã'],
  ])('horário de envio: %s', async (_n, horario, agora, quando) => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    vi.useFakeTimers(); vi.setSystemTime(new Date(agora))
    prisma.evento.findMany.mockResolvedValue([{ id: 'e1', titulo: 'X', horario, data: new Date('2026-03-01T00:00:00Z') }])
    prisma.pushSubscription.findMany.mockResolvedValue(subs)
    prisma.config.findUnique.mockResolvedValue(null)
    prisma.config.create.mockResolvedValue({})
    prisma.config.deleteMany.mockResolvedValue({})
    webpush.default.sendNotification.mockResolvedValue({})
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 1 })
    expect(JSON.parse(webpush.default.sendNotification.mock.calls[0][1]).corpo).toMatch(new RegExp(`^${quando}`))
  })
  test('remove inscrição expirada (410) sem contar como enviada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo')
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-03-01T15:45:00Z'))
    prisma.evento.findMany.mockResolvedValue([{ id: 'e1', titulo: 'Culto', horario: '19:00', data: new Date('2026-03-01T00:00:00Z') }])
    prisma.pushSubscription.findMany.mockResolvedValue(subs)
    prisma.config.findUnique.mockResolvedValue(null)
    prisma.config.create.mockRejectedValue(new Error('dup'))
    prisma.config.deleteMany.mockRejectedValue(new Error('x'))
    webpush.default.sendNotification.mockRejectedValue({ statusCode: 410 })
    expect(await json(await call('Bearer segredo'))).toEqual({ enviados: 0 })
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({ where: { endpoint: 'e1' } })
  })
})

describe('/api/galeria-categorias', () => {
  test('GET lista; erro vira lista vazia', async () => {
    prisma.galeriaCategoria.findMany.mockResolvedValueOnce([{ id: 1 }])
    expect(await json(await GC_LISTA())).toEqual([{ id: 1 }])
    prisma.galeriaCategoria.findMany.mockRejectedValueOnce(new Error('db'))
    expect(await json(await GC_LISTA())).toEqual([])
  })
  test('POST exige permissão e valida', async () => {
    expect((await GC_POST(req('/g', { body: {} }))).status).toBe(401)
    loginAs('EDITOR', { galeria: true })
    expect((await GC_POST(req('/g', { body: { nome: ' ' } }))).status).toBe(400)
    prisma.galeriaCategoria.create.mockImplementation(async ({ data }: any) => data)
    expect(await json(await GC_POST(req('/g', { body: { nome: ' Cultos ', descricao: ' d ', ordem: '3' } })))).toEqual({ nome: 'Cultos', descricao: 'd', ordem: 3 })
    expect((await json(await GC_POST(req('/g', { body: { nome: 'a', ordem: 'x' } })))).ordem).toBe(0)
  })
  test('PUT/DELETE', async () => {
    const put = (body: unknown, id = ID) => GC_PUT(req('/g', { method: 'PUT', body }), params({ id }))
    const del = (id = ID) => GC_DELETE(req('/g', { method: 'DELETE' }), params({ id }))
    expect((await put({})).status).toBe(401)
    expect((await del()).status).toBe(401)
    loginAs('ADMIN')
    expect((await put({}, 'x')).status).toBe(400)
    expect((await del('x')).status).toBe(400)
    expect((await put({ capaUrl: 'http://x' })).status).toBe(400)
    prisma.galeriaCategoria.update.mockImplementation(async ({ data }: any) => data)
    expect(await json(await put({ nome: ' N ', descricao: '', ordem: '2', capaUrl: 'https://x.com/a.png' })))
      .toEqual({ nome: 'N', descricao: null, ordem: 2, capaUrl: 'https://x.com/a.png' })
    expect(await json(await put({ capaUrl: null }))).toEqual({ capaUrl: null })
    prisma.galeriaCategoria.update.mockRejectedValueOnce(new Error('x'))
    expect((await put({ nome: 'a' })).status).toBe(404)
    prisma.galeriaCategoria.delete.mockResolvedValueOnce({})
    expect((await del()).status).toBe(200)
    expect(prisma.foto.updateMany).toHaveBeenCalledWith({ where: { categoriaId: ID }, data: { categoriaId: null } })
    prisma.foto.updateMany.mockRejectedValueOnce(new Error('x'))
    expect((await del()).status).toBe(404)
  })
})
