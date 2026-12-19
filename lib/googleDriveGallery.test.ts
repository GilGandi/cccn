import { describe, test, expect, vi, afterEach } from 'vitest'
import { getGoogleDriveGallery, getGoogleDriveGalleryFolderName, limparCacheDrive, proximaRenovacao, renovarCacheDrive } from './googleDriveGallery'

const ROOT = 'rootFolder1234'
const SUB = 'subFolder12345'
const IMG = 'imgFile123456'
const VID = 'vidFile123456'

const link = (href: string, label: string) => `<a href="${href}" aria-label="${label}"><div>${label}</div></a>`
const folder = (id: string, name: string) => link(`https://drive.google.com/drive/folders/${id}`, name)
const file = (id: string, name: string) => link(`https://drive.google.com/file/d/${id}/view`, name)

function mockDrive(pages: Record<string, string>, status = 200) {
  vi.stubGlobal('fetch', vi.fn(async (url: URL) => {
    const id = url.searchParams.get('id')!
    return new Response(pages[id] ?? '', { status })
  }))
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); limparCacheDrive() })

describe('configuração', () => {
  test('exige GOOGLE_DRIVE_GALLERY_FOLDER_URL', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', '')
    await expect(getGoogleDriveGallery()).rejects.toThrow('Configure GOOGLE_DRIVE_GALLERY_FOLDER_URL')
  })
  test('recusa ID de pasta inválido', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', 'curto')
    await expect(getGoogleDriveGallery()).rejects.toThrow('ID de pasta válido')
  })
  test.each([
    [`https://drive.google.com/drive/folders/${ROOT}?usp=sharing`],
    [`https://drive.google.com/open?id=${ROOT}`],
    [ROOT],
  ])('aceita o link/ID %s', async url => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', url)
    mockDrive({ [ROOT]: '' })
    expect(await getGoogleDriveGallery()).toEqual([])
    expect((fetch as any).mock.calls[0][0].searchParams.get('id')).toBe(ROOT)
  })
})

describe('leitura da galeria', () => {
  test('monta álbuns a partir das subpastas, separando fotos e vídeos', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({
      [ROOT]: folder(SUB, 'Culto de Páscoa') + file('ignoradoFile12', 'Leia-me.pdf') + folder(ROOT, 'raiz'),
      [SUB]: file(IMG, 'foto 1.JPG') + file(VID, 'video &amp; som.mp4') + file('textoFile1234', 'notas.txt') + file(IMG, 'foto 1.JPG'),
    })
    const [album] = await getGoogleDriveGallery()
    expect(album).toMatchObject({ id: SUB, nome: 'Culto de Páscoa', descricao: null, categoria: null })
    expect(album.fotos).toHaveLength(2)
    expect(album.fotos[0]).toMatchObject({ id: IMG, tipo: 'imagem', url: album.fotos[0].thumbnailUrl })
    expect(album.fotos[0].thumbnailUrl).toContain(`id=${IMG}`)
    expect(album.fotos[1]).toMatchObject({ id: VID, tipo: 'video', url: `/api/galeria-drive/download?id=${VID}&preview=1` })
    expect(album.capaUrl).toBe(album.fotos[0].thumbnailUrl)
  })

  test('álbum só com vídeos fica sem capa', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({ [ROOT]: folder(SUB, 'Vídeos'), [SUB]: file(VID, 'a.mov') })
    expect((await getGoogleDriveGallery())[0].capaUrl).toBeNull()
  })

  test('lê nomes de links com title, data-tooltip ou texto e aceita hrefs alternativos', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({
      [ROOT]: `<a href="https://drive.google.com/drive/u/0/folders/${SUB}" title="Open Pasta A">x</a>`
        + `<a href="https://drive.google.com/open?id=otherFolder99" data-tooltip="Nada.png">x</a><a>sem href</a><a href="https://google.com">fora</a>`,
      [SUB]: `<a href="https://drive.google.com/file/d/${IMG}/view">  <span>Foto&nbsp;</span> final.png </a>`,
    })
    const [album] = await getGoogleDriveGallery()
    expect(album.nome).toBe('Pasta A')
    expect(album.fotos.map(f => f.id)).toEqual([IMG])
  })

  test('erro HTTP e pasta privada geram mensagens claras', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({}, 403)
    await expect(getGoogleDriveGallery()).rejects.toThrow('status 403')
    mockDrive({ [ROOT]: '<html>accounts.google.com ServiceLogin</html>' })
    await expect(getGoogleDriveGallery()).rejects.toThrow('não está pública')
  })
})

describe('nome da pasta', () => {
  test('usa <title> sem o sufixo do Google Drive, ou o <h1>, ou um padrão', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({ [ROOT]: '<title>Fotos CCCN - Google Drive</title>' })
    expect(await getGoogleDriveGalleryFolderName()).toBe('Fotos CCCN')
    limparCacheDrive(); mockDrive({ [ROOT]: '<h1>Minha &amp; Pasta</h1>' })
    expect(await getGoogleDriveGalleryFolderName()).toBe('Minha & Pasta')
    limparCacheDrive(); mockDrive({ [ROOT]: '<p>nada</p>' })
    expect(await getGoogleDriveGalleryFolderName()).toBe('Pasta pública do Google Drive')
  })
})

describe('cache', () => {
  test('reaproveita a leitura até a renovação da madrugada e une chamadas simultâneas', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({ [ROOT]: folder(SUB, 'Álbum'), [SUB]: file(IMG, 'a.jpg') })
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>
    await Promise.all([getGoogleDriveGallery(), getGoogleDriveGallery(), getGoogleDriveGallery()])
    await getGoogleDriveGallery()
    expect(fetchMock).toHaveBeenCalledTimes(2) // raiz + 1 subpasta, uma vez só
    await getGoogleDriveGallery({ atualizar: true })
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  test('recarregar limpa também a cópia do módulo usada pela página pública', async () => {
    // O Next carrega este arquivo duas vezes (rotas de API e páginas); simula isso com uma segunda instância
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    vi.resetModules()
    const copiaDaPagina = await import('./googleDriveGallery')
    expect(copiaDaPagina.getGoogleDriveGallery).not.toBe(getGoogleDriveGallery)
    mockDrive({ [ROOT]: folder(SUB, 'Álbum'), [SUB]: file(IMG, 'a.jpg') })
    expect((await copiaDaPagina.getGoogleDriveGallery())[0].fotos).toHaveLength(1)
    mockDrive({ [ROOT]: folder(SUB, 'Álbum'), [SUB]: file(IMG, 'a.jpg') + file(VID, 'b.mp4') })
    limparCacheDrive() // botão do admin, na cópia das rotas de API
    expect((await copiaDaPagina.getGoogleDriveGallery())[0].fotos).toHaveLength(2)
  })

  test('erro não fica guardado no cache', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({}, 500)
    await expect(getGoogleDriveGallery()).rejects.toThrow()
    mockDrive({ [ROOT]: '' })
    expect(await getGoogleDriveGallery()).toEqual([])
  })
})

test('renovação diária às 3h de Brasília (06:00 UTC)', () => {
  expect(new Date(proximaRenovacao(Date.parse('2026-12-19T14:00:00Z'))).toISOString()).toBe('2026-12-20T06:00:00.000Z')
  expect(new Date(proximaRenovacao(Date.parse('2026-12-19T05:59:00Z'))).toISOString()).toBe('2026-12-19T06:00:00.000Z')
  expect(new Date(proximaRenovacao(Date.parse('2026-12-19T06:00:00Z'))).toISOString()).toBe('2026-12-20T06:00:00.000Z')
})

describe('renovação sem o visitante esperar', () => {
  test('cache vencido devolve a versão anterior na hora e relê por trás', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T14:00:00Z'))
    mockDrive({ [ROOT]: folder(SUB, 'Antigo'), [SUB]: file(IMG, 'a.jpg') })
    expect((await getGoogleDriveGallery())[0].nome).toBe('Antigo')
    vi.setSystemTime(new Date('2026-12-20T07:00:00Z')) // passou das 3h
    mockDrive({ [ROOT]: folder(SUB, 'Novo'), [SUB]: file(IMG, 'a.jpg') })
    expect((await getGoogleDriveGallery())[0].nome).toBe('Antigo') // não espera o Drive
    await vi.waitFor(async () => expect((await getGoogleDriveGallery())[0].nome).toBe('Novo'))
  })

  test('renovação das 3h troca o conteúdo; se o Drive falhar, mantém o anterior', async () => {
    vi.stubEnv('GOOGLE_DRIVE_GALLERY_FOLDER_URL', ROOT)
    mockDrive({ [ROOT]: folder(SUB, 'Antigo'), [SUB]: file(IMG, 'a.jpg') })
    await getGoogleDriveGallery()
    mockDrive({}, 500)
    await renovarCacheDrive()
    expect((await getGoogleDriveGallery())[0].nome).toBe('Antigo')
    mockDrive({ [ROOT]: folder(SUB, 'Novo'), [SUB]: file(IMG, 'a.jpg') })
    await renovarCacheDrive()
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>
    fetchMock.mockClear()
    expect((await getGoogleDriveGallery())[0].nome).toBe('Novo')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
