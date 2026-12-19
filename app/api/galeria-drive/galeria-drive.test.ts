import { describe, test, expect, vi, afterEach } from 'vitest'
import { prisma, loginAs, req, json } from '@/test/mocks'

const gal = vi.hoisted(() => ({ getConfiguredGallery: vi.fn() }))
const drive = vi.hoisted(() => ({ getGoogleDriveGallery: vi.fn(), getGoogleDriveGalleryFolderName: vi.fn(), limparCacheDrive: vi.fn() }))
vi.mock('@/lib/galleryAlbums', () => gal)
vi.mock('@/lib/googleDriveGallery', () => drive)

import { GET, PUT } from './route'
import { GET as DOWNLOAD } from './download/route'

afterEach(() => vi.unstubAllGlobals())
const ipN = (() => { let n = 0; return () => ({ 'x-forwarded-for': `40.0.0.${++n}` }) })()

describe('GET /api/galeria-drive', () => {
  const get = () => GET(req('/api/galeria-drive', { headers: ipN() }))
  test('devolve álbuns e nome da pasta, sem cache', async () => {
    gal.getConfiguredGallery.mockResolvedValue([{ id: 'a' }])
    drive.getGoogleDriveGalleryFolderName.mockResolvedValue('Fotos')
    const res = await get()
    expect(await json(res)).toEqual({ albuns: [{ id: 'a' }], nomePasta: 'Fotos' })
    expect(res.headers.get('cache-control')).toContain('no-store')
  })
  test('erro vira 503 com mensagem genérica (sem detalhes internos)', async () => {
    gal.getConfiguredGallery.mockRejectedValue(new Error('Configure GOOGLE_DRIVE_GALLERY_FOLDER_URL'))
    drive.getGoogleDriveGalleryFolderName.mockResolvedValue('x')
    const res = await get()
    expect(res.status).toBe(503)
    const { error } = await json(res)
    expect(error).toContain('indisponível')
    expect(error).not.toContain('GOOGLE_DRIVE')
  })
  test('?atualizar=1 esvazia o cache só para quem gerencia a galeria', async () => {
    gal.getConfiguredGallery.mockResolvedValue([])
    drive.getGoogleDriveGalleryFolderName.mockResolvedValue('x')
    drive.limparCacheDrive.mockClear()
    const recarregar = () => GET(req('/api/galeria-drive?atualizar=1', { headers: ipN() }))
    loginAs(null)
    expect((await recarregar()).status).toBe(401)
    loginAs('EDITOR', { agenda: true })
    expect((await recarregar()).status).toBe(403)
    expect(drive.limparCacheDrive).not.toHaveBeenCalled()
    loginAs('EDITOR', { galeria: true }, 'cgaleria00000000000000001')
    expect((await recarregar()).status).toBe(200)
    expect(drive.limparCacheDrive).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 5; i++) await recarregar()
    expect((await recarregar()).status).toBe(429)
    loginAs(null)
  })
  test('limita 30 requisições por minuto por IP', async () => {
    gal.getConfiguredGallery.mockResolvedValue([])
    drive.getGoogleDriveGalleryFolderName.mockResolvedValue('x')
    const h = { 'x-forwarded-for': '41.0.0.1' }
    for (let i = 0; i < 30; i++) expect((await GET(req('/g', { headers: h }))).status).toBe(200)
    expect((await GET(req('/g', { headers: h }))).status).toBe(429)
  })
})

describe('PUT /api/galeria-drive', () => {
  const put = (body: unknown) => PUT(req('/g', { method: 'PUT', body }))
  const albuns = [{ id: 'album1', nome: 'Drive', fotos: [{ url: 'f1' }] }]

  test('exige permissão galeria', async () => {
    expect((await put({})).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await put({})).status).toBe(403)
  })
  test.each([
    [{}, 'Álbum'],
    [{ albumId: 'a', nome: 5 }, 'título'],
    [{ albumId: 'a', descricao: 5 }, 'descrição'],
    [{ albumId: 'a', categoria: 5 }, 'categoria'],
    [{ albumId: 'a', capaUrl: 5 }, 'capa'],
  ])('valida %#', async (body, msg) => {
    loginAs('ADMIN')
    const res = await put(body)
    expect(res.status).toBe(400)
    expect((await json(res)).error).toContain(msg)
  })
  test('subpasta fora da pasta configurada → 404; capa de outra pasta → 400', async () => {
    loginAs('ADMIN')
    drive.getGoogleDriveGallery.mockResolvedValue(albuns)
    expect((await put({ albumId: 'outro' })).status).toBe(404)
    expect((await put({ albumId: 'album1', capaUrl: 'estranha' })).status).toBe(400)
  })
  test('salva a configuração do álbum', async () => {
    loginAs('ADMIN')
    drive.getGoogleDriveGallery.mockResolvedValue(albuns)
    prisma.galeriaCategoria.upsert.mockResolvedValue({ driveFolderId: 'album1' })
    expect(await json(await put({ albumId: 'album1', nome: ' Páscoa ', descricao: ' d ', categoria: ' Cultos ', capaUrl: ' f1 ' }))).toEqual({ ok: true, albumId: 'album1' })
    expect(prisma.galeriaCategoria.upsert.mock.calls[0][0].update).toEqual({ nome: 'Páscoa', descricao: 'd', capaUrl: 'f1', categoria: 'Cultos' })
    await put({ albumId: 'album1', nome: ' ' })
    expect(prisma.galeriaCategoria.upsert.mock.calls[1][0].update).toMatchObject({ nome: 'Drive', descricao: null, capaUrl: null, categoria: null })
  })
  test('falha ao salvar → 503', async () => {
    loginAs('ADMIN')
    drive.getGoogleDriveGallery.mockResolvedValue(albuns)
    prisma.galeriaCategoria.upsert.mockRejectedValue(new Error('db'))
    expect((await put({ albumId: 'album1' })).status).toBe(503)
    drive.getGoogleDriveGallery.mockRejectedValue('x')
    expect((await json(await put({ albumId: 'album1' }))).error).toContain('Não foi possível salvar')
  })
})

describe('GET /api/galeria-drive/download', () => {
  const FILE = 'fileId1234567'
  const go = (qs: string, headers: Record<string, string> = {}) => DOWNLOAD(req(`/d?${qs}`, { headers: { ...ipN(), ...headers } }))
  const permitir = () => drive.getGoogleDriveGallery.mockResolvedValue([{ fotos: [{ id: FILE }] }])
  const upstream = (status: number, type: string, extra: Record<string, string> = {}) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bytes', { status, headers: { 'content-type': type, ...extra } })))

  test('rejeita ID malformado', async () => {
    expect((await go('id=../etc')).status).toBe(400)
    expect((await go('')).status).toBe(400)
  })
  test('só serve arquivos que pertencem à galeria (não vira proxy aberto)', async () => {
    permitir()
    expect((await go('id=outroArquivo123')).status).toBe(404)
  })
  test('baixa a imagem como anexo com nome seguro', async () => {
    permitir(); upstream(200, 'image/jpeg; charset=x', { 'content-length': '5' })
    const res = await go(`id=${FILE}&name=${encodeURIComponent('foto/../"x".')}`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="foto-..--x-\.\.jpg"/)
    expect(res.headers.get('content-length')).toBe('5')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })
  test('preview de vídeo é inline e repassa Range/Content-Range', async () => {
    permitir(); upstream(206, 'video/mp4', { 'content-range': 'bytes 0-4/10', 'accept-ranges': 'bytes' })
    const res = await go(`id=${FILE}&preview=1`, { range: 'bytes=0-4' })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-disposition')).toMatch(/^inline;/)
    expect(res.headers.get('content-range')).toBe('bytes 0-4/10')
    expect((fetch as any).mock.calls[0][1].headers.Range).toBe('bytes=0-4')
  })
  test('formato incompatível, erro do Drive e falha de rede → 502', async () => {
    permitir()
    upstream(200, 'text/html')
    expect((await go(`id=${FILE}`)).status).toBe(502)
    upstream(500, 'image/png')
    expect((await go(`id=${FILE}`)).status).toBe(502)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('rede') }))
    expect((await go(`id=${FILE}`)).status).toBe(502)
  })
  test('limita 120 requisições por minuto por IP', async () => {
    const h = ipN()
    for (let i = 0; i < 120; i++) await DOWNLOAD(req('/d?id=x', { headers: h }))
    expect((await DOWNLOAD(req('/d?id=x', { headers: h }))).status).toBe(429)
  })
})
