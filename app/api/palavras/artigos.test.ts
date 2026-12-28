import { describe, test, expect, beforeEach, vi } from 'vitest'
import { prisma, loginAs, req, params, json, ID, ID2 } from '@/test/mocks'
import { POST } from './route'
import { GET, PUT, DELETE } from './[id]/route'
import { GET as TODAS } from './todas/route'
import { POST as UPLOAD } from './imagens/route'
import { GET as IMAGEM } from './imagens/[id]/route'
import { ARTIGO_MAX } from '@/lib/richtext'

const artigo = { tipo: 'artigo', titulo: 'Fé que move', conteudo: '<p>texto</p>', resumo: 'r', categoria: 'Devocional', publicado: true }
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])

beforeEach(() => {
  prisma.palavra.create.mockImplementation(async ({ data }: any) => ({ id: ID, ...data }))
  prisma.palavra.update.mockImplementation(async ({ data }: any) => ({ id: ID, ...data }))
})

describe('criar e editar artigo', () => {
  test('cria com endereço próprio; repetido ganha número', async () => {
    loginAs('EDITOR', { palavras: true })
    prisma.palavra.findUnique.mockResolvedValueOnce({ id: ID2 }).mockResolvedValueOnce(null)
    expect(await json(await POST(req('/x', { body: artigo })))).toMatchObject({ tipo: 'artigo', slug: 'fe-que-move-2', conteudo: '<p>texto</p>', categoria: 'Devocional' })
  })
  test('muitos títulos iguais ainda geram endereço', async () => {
    loginAs('ADMIN')
    prisma.palavra.findUnique.mockResolvedValue({ id: ID2 })
    expect((await json(await POST(req('/x', { body: artigo })))).slug).toMatch(/^fe-que-move-\d{13}$/)
  })
  test('mensagem comum não recebe campos de artigo', async () => {
    loginAs('ADMIN')
    await POST(req('/x', { body: { titulo: 'a', conteudo: '<p>x</p>' } }))
    expect(prisma.palavra.create.mock.calls[0][0].data).not.toHaveProperty('conteudo')
  })
  test.each([
    [{ conteudo: '' }, 'Escreva o texto'],
    [{ conteudo: 'a'.repeat(ARTIGO_MAX + 1) }, 'longo demais'],
    [{ capaUrl: 'javascript:alert(1)' }, 'capa inválida'],
  ])('rejeita %#', async (extra, msg) => {
    loginAs('ADMIN')
    for (const r of [await POST(req('/x', { body: { ...artigo, ...extra } })), await PUT(req('/x', { method: 'PUT', body: { ...artigo, ...extra } }), params({ id: ID }))]) {
      expect(r.status).toBe(400)
      expect((await json(r)).error).toContain(msg)
    }
  })
  test('rascunho pode ficar sem texto', async () => {
    loginAs('ADMIN')
    expect((await POST(req('/x', { body: { ...artigo, conteudo: '', publicado: false } }))).status).toBe(200)
  })
  test('editar o título não muda o endereço', async () => {
    loginAs('ADMIN')
    prisma.palavra.findUnique.mockResolvedValue({ slug: 'antigo' })
    await PUT(req('/x', { method: 'PUT', body: artigo }), params({ id: ID }))
    expect(prisma.palavra.update.mock.calls[0][0].data).not.toHaveProperty('slug')
  })
})

describe('leitura pelo painel', () => {
  test('visitante e editor sem permissão não veem rascunhos', async () => {
    expect((await TODAS(req('/x'))).status).toBe(401)
    expect((await GET(req('/x'), params({ id: ID }))).status).toBe(401)
    loginAs('EDITOR', {})
    expect((await TODAS(req('/x'))).status).toBe(403)
  })
  test('lista tudo e abre uma palavra', async () => {
    loginAs('ADMIN')
    prisma.palavra.findMany.mockResolvedValue([{ id: ID, publicado: false }])
    expect(await json(await TODAS(req('/x')))).toHaveLength(1)
    expect(prisma.palavra.findMany.mock.calls[0][0].where).toBeUndefined()
    prisma.palavra.findUnique.mockResolvedValueOnce({ id: ID }).mockResolvedValueOnce(null)
    expect((await GET(req('/x'), params({ id: ID }))).status).toBe(200)
    expect((await GET(req('/x'), params({ id: ID }))).status).toBe(404)
    expect((await GET(req('/x'), params({ id: 'z' }))).status).toBe(400)
  })
})

describe('excluir artigo', () => {
  test('apaga só as imagens que nenhum outro artigo usa', async () => {
    loginAs('ADMIN')
    prisma.palavra.delete.mockResolvedValue({ conteudo: `<img src="/api/palavras/imagens/${ID}">`, capaUrl: `/api/palavras/imagens/${ID2}` })
    prisma.palavra.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1)
    expect((await DELETE(req('/x', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
    expect(prisma.palavraImagem.deleteMany.mock.calls).toEqual([[{ where: { id: ID } }]])
  })
  test('falha ao limpar imagem não desfaz a exclusão', async () => {
    loginAs('ADMIN')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    prisma.palavra.delete.mockResolvedValue({ capaUrl: `/api/palavras/imagens/${ID}` })
    prisma.palavra.count.mockRejectedValue(new Error('x'))
    expect((await DELETE(req('/x', { method: 'DELETE' }), params({ id: ID }))).status).toBe(200)
  })
})

describe('imagens', () => {
  const enviar = (parte?: Blob, headers: Record<string, string> = {}) => {
    const fd = new FormData()
    if (parte) fd.append('file', parte, 'a.jpg')
    return UPLOAD(new (req('/x').constructor as any)('http://localhost/x', { method: 'POST', body: fd, headers }))
  }
  test('exige permissão', async () => { expect((await enviar(new Blob([JPG]))).status).toBe(401) })
  test('envia e devolve a URL', async () => {
    loginAs('EDITOR', { palavras: true })
    prisma.palavraImagem.count.mockResolvedValue(0)
    prisma.palavraImagem.create.mockResolvedValue({ id: ID })
    expect(await json(await enviar(new Blob([JPG])))).toEqual({ url: `/api/palavras/imagens/${ID}` })
    expect(prisma.palavraImagem.create.mock.calls[0][0].data.mime).toBe('image/jpeg')
  })
  test('recusa ausente, formato errado, grande demais e acima do limite', async () => {
    loginAs('ADMIN')
    expect((await enviar()).status).toBe(400)
    expect((await enviar(new Blob(['<svg/>']))).status).toBe(400)
    expect((await enviar(new Blob([new Uint8Array(3 * 1024 * 1024 + 1)]))).status).toBe(413)
    expect((await enviar(new Blob([JPG]), { 'content-length': '99999999' })).status).toBe(413)
    expect((await UPLOAD(req('/x', { body: {} }))).status).toBe(400)
    prisma.palavraImagem.count.mockResolvedValue(500)
    expect((await enviar(new Blob([JPG]))).status).toBe(400)
  })
  test('serve a imagem com cache; 304 e 404', async () => {
    prisma.palavraImagem.findUnique.mockResolvedValueOnce({ mime: 'image/jpeg', dados: JPG }).mockResolvedValueOnce(null)
    const r = await IMAGEM(new Request('http://x'), params({ id: ID }))
    expect(r.headers.get('content-type')).toBe('image/jpeg')
    expect(r.headers.get('cache-control')).toContain('immutable')
    expect((await IMAGEM(new Request('http://x', { headers: { 'if-none-match': r.headers.get('etag')! } }), params({ id: ID }))).status).toBe(304)
    expect((await IMAGEM(new Request('http://x'), params({ id: ID }))).status).toBe(404)
    expect((await IMAGEM(new Request('http://x'), params({ id: 'z' }))).status).toBe(404)
  })
})
