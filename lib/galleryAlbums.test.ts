import { test, expect, vi } from 'vitest'
import { prisma } from '@/test/mocks'

const drive = vi.hoisted(() => ({ getGoogleDriveGallery: vi.fn() }))
vi.mock('@/lib/googleDriveGallery', () => drive)

import { getConfiguredGallery } from './galleryAlbums'

const album = (id: string, extra: object = {}) => ({ id, nome: `Álbum ${id}`, descricao: 'desc Drive', capaUrl: 'cover-drive', categoria: null, fotos: [{ url: 'f1' }, { url: 'f2' }], ...extra })

test('sem álbuns no Drive não consulta o banco', async () => {
  drive.getGoogleDriveGallery.mockResolvedValue([])
  expect(await getConfiguredGallery()).toEqual([])
  expect(prisma.galeriaCategoria.findMany).not.toHaveBeenCalled()
})

test('álbum sem configuração mantém os dados do Drive', async () => {
  drive.getGoogleDriveGallery.mockResolvedValue([album('a')])
  prisma.galeriaCategoria.findMany.mockResolvedValue([])
  expect((await getConfiguredGallery())[0]).toMatchObject({ nome: 'Álbum a', descricao: 'desc Drive', capaUrl: 'cover-drive', categoria: null })
})

test('configuração do admin sobrescreve nome, descrição, categoria e capa (se a foto existir no álbum)', async () => {
  drive.getGoogleDriveGallery.mockResolvedValue([album('a'), album('b')])
  prisma.galeriaCategoria.findMany.mockResolvedValue([
    { driveFolderId: 'a', nome: '  Páscoa ', descricao: null, capaUrl: 'f2', categoria: 'Cultos' },
    { driveFolderId: 'b', nome: ' ', descricao: 'minha', capaUrl: 'foto-que-sumiu', categoria: null },
  ])
  const [a, b] = await getConfiguredGallery()
  expect(a).toMatchObject({ nome: 'Páscoa', descricao: 'desc Drive', capaUrl: 'f2', categoria: 'Cultos' })
  expect(b).toMatchObject({ nome: 'Álbum b', descricao: 'minha', capaUrl: 'cover-drive' })
})
