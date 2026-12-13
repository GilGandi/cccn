import { describe, test, expect } from 'vitest'
import { prisma, loginAs, req, params, json, ID } from '@/test/mocks'
import { GET, POST } from './route'
import { PUT, DELETE } from './[id]/route'

test('somente o Super Admin acessa', async () => {
  expect((await GET(req('/p'))).status).toBe(401)
  loginAs('ADMIN')
  expect((await GET(req('/p'))).status).toBe(403)
  expect((await POST(req('/p', { body: { nome: 'x' } }))).status).toBe(403)
  expect((await PUT(req('/p', { method: 'PUT', body: {} }), params({ id: ID }))).status).toBe(403)
  expect((await DELETE(req('/p', { method: 'DELETE' }), params({ id: ID }))).status).toBe(403)
})

describe('Super Admin', () => {
  test('GET lista e não derruba a tela se o banco falhar', async () => {
    loginAs('SUPERADMIN')
    prisma.perfil.findMany.mockResolvedValueOnce([{ id: 1 }])
    expect(await json(await GET(req('/p')))).toEqual([{ id: 1 }])
    prisma.perfil.findMany.mockRejectedValueOnce(new Error('db'))
    const res = await GET(req('/p'))
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual([])
  })
  test('POST cria perfil com permissões em JSON', async () => {
    loginAs('SUPERADMIN')
    prisma.perfil.create.mockImplementation(async ({ data }: any) => data)
    expect(await json(await POST(req('/p', { body: { nome: ' Mídia ', descricao: ' d ', permissoes: { galeria: true } } }))))
      .toEqual({ nome: 'Mídia', descricao: 'd', permissoes: '{"galeria":true}' })
    expect((await json(await POST(req('/p', { body: { nome: 'a' } })))).permissoes).toBe('{}')
    expect((await POST(req('/p', { body: { nome: ' ' } }))).status).toBe(400)
  })
  test('PUT valida, 404 e atualiza', async () => {
    loginAs('SUPERADMIN')
    const put = (body: unknown, id = ID) => PUT(req('/p', { method: 'PUT', body }), params({ id }))
    expect((await put({}, 'x')).status).toBe(400)
    prisma.perfil.findUnique.mockResolvedValueOnce(null)
    expect((await put({})).status).toBe(404)
    prisma.perfil.findUnique.mockResolvedValue({ id: ID })
    prisma.perfil.update.mockImplementation(async ({ data }: any) => data)
    expect(await json(await put({ nome: ' N ', descricao: ' ', permissoes: { agenda: true } })))
      .toEqual({ nome: 'N', descricao: null, permissoes: '{"agenda":true}' })
  })
  test('DELETE protege perfis do sistema', async () => {
    loginAs('SUPERADMIN')
    const del = (id = ID) => DELETE(req('/p', { method: 'DELETE' }), params({ id }))
    expect((await del('x')).status).toBe(400)
    prisma.perfil.findUnique.mockResolvedValueOnce(null)
    expect((await del()).status).toBe(404)
    prisma.perfil.findUnique.mockResolvedValueOnce({ id: ID, sistema: true })
    expect((await del()).status).toBe(403)
    expect(prisma.perfil.delete).not.toHaveBeenCalled()
    prisma.perfil.findUnique.mockResolvedValueOnce({ id: ID, sistema: false })
    expect(await json(await del())).toEqual({ ok: true })
  })
})
