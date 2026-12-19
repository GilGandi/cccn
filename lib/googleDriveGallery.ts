export type DriveMedia = {
  id: string
  /** Para imagens, URL da miniatura; para vídeos, URL de reprodução do proxy. */
  url: string
  /** Miniatura leve para capas e cartões. */
  thumbnailUrl: string
  legenda: null
  tipo: 'imagem' | 'video'
}

export type DriveAlbum = {
  id: string
  nome: string
  descricao: string | null
  capaUrl: string | null
  categoria: string | null
  /** Mantido como `fotos` para não quebrar a resposta e as configurações existentes. Pode conter fotos e vídeos. */
  fotos: DriveMedia[]
}

type DriveEntry = { id: string; name: string; isFolder: boolean }

const DRIVE_EMBED = 'https://drive.google.com/embeddedfolderview'
const FOLDER_ID_PATTERN = /^[a-zA-Z0-9_-]{10,200}$/
const IMAGE_EXTENSIONS = /\.(avif|bmp|gif|heic|heif|jpeg|jpg|png|tif|tiff|webp)$/i
const VIDEO_EXTENSIONS = /\.(3gp|avi|m4v|mkv|mov|mp4|mpeg|mpg|webm|wmv)$/i

function folderIdFromEnv(): string {
  const configured = process.env.GOOGLE_DRIVE_GALLERY_FOLDER_URL?.trim()
  if (!configured) throw new Error('Configure GOOGLE_DRIVE_GALLERY_FOLDER_URL com o link da pasta pública do Google Drive.')
  const folderMatch = configured.match(/\/folders\/([a-zA-Z0-9_-]+)/)
  const queryMatch = configured.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  const id = folderMatch?.[1] ?? queryMatch?.[1] ?? configured
  if (!FOLDER_ID_PATTERN.test(id)) throw new Error('GOOGLE_DRIVE_GALLERY_FOLDER_URL não contém um ID de pasta válido.')
  return id
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\\u003d/gi, '=').replace(/\\u0026/gi, '&').replace(/\\x3d/gi, '=')
}

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))
  return match ? decodeHtml(match[2]).trim() : null
}

function driveIdFromHref(href: string): { id: string; isFolder: boolean } | null {
  const decoded = decodeHtml(href)
  const folder = decoded.match(/(?:\/folders\/|\/drive\/(?:u\/\d+\/)?folders\/)([a-zA-Z0-9_-]+)/)
  if (folder) return { id: folder[1], isFolder: true }
  const file = decoded.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)
  if (file) return { id: file[1], isFolder: false }
  const open = decoded.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  if (open) return { id: open[1], isFolder: false }
  return null
}

function isMediaName(name: string): boolean {
  return IMAGE_EXTENSIONS.test(name) || VIDEO_EXTENSIONS.test(name)
}

function entriesFromHtml(source: string): DriveEntry[] {
  const html = decodeHtml(source)
  const entries = new Map<string, DriveEntry>()
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi) ?? []

  for (const anchor of anchors) {
    const opening = anchor.match(/^<a\b[^>]*>/i)?.[0] ?? anchor
    const href = attr(opening, 'href')
    if (!href) continue
    const driveRef = driveIdFromHref(href)
    if (!driveRef || !FOLDER_ID_PATTERN.test(driveRef.id)) continue

    const label = attr(opening, 'aria-label')
      || attr(opening, 'title')
      || attr(opening, 'data-tooltip')
      || anchor.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    const name = decodeHtml(label).replace(/^Open\s+/i, '').trim()
    if (!driveRef.isFolder && !isMediaName(name)) continue
    if (!entries.has(driveRef.id)) entries.set(driveRef.id, { id: driveRef.id, name: name || driveRef.id, isFolder: driveRef.isFolder })
  }

  return [...entries.values()]
}

async function folderPage(folderId: string): Promise<string> {
  const url = new URL(DRIVE_EMBED)
  url.searchParams.set('id', folderId)
  url.hash = 'grid'
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CCCNGallery/1.0)' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`Não foi possível ler a pasta pública do Google Drive (status ${response.status}).`)
  const html = await response.text()
  if (/accounts\.google\.com|ServiceLogin/i.test(html) && !/flip-entry|drive-viewer/i.test(html)) {
    throw new Error('A pasta do Google Drive não está pública. Ajuste o acesso para “Qualquer pessoa com o link — Leitor”.')
  }
  return html
}

async function listFolder(folderId: string): Promise<DriveEntry[]> {
  const entries = entriesFromHtml(await folderPage(folderId))
  return entries.filter(entry => entry.id !== folderId)
}

function photosToAlbum(folder: DriveEntry, items: DriveEntry[]): DriveAlbum | null {
  const fotos: DriveMedia[] = items
    .filter(item => !item.isFolder && isMediaName(item.name))
    .map(item => {
      const tipo = IMAGE_EXTENSIONS.test(item.name) ? 'imagem' as const : 'video' as const
      const thumbnailUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w640`
      const url = tipo === 'imagem'
        ? thumbnailUrl
        : `/api/galeria-drive/download?id=${encodeURIComponent(item.id)}&preview=1`
      return { id: item.id, url, thumbnailUrl, legenda: null, tipo }
    })
  const primeiraCapa = fotos.find(item => item.tipo === 'imagem')?.thumbnailUrl ?? null
  return { id: folder.id, nome: folder.name, descricao: null, capaUrl: primeiraCapa, categoria: null, fotos }
}

/**
 * Cache em memória com "single-flight": cada leitura da galeria custa 1 + N requisições ao Google
 * Drive, e as rotas públicas não podem repassar esse custo a cada visita (abuso derrubaria a galeria e
 * faria o Google limitar o IP do servidor). Requisições simultâneas compartilham a mesma leitura e
 * erros não ficam guardados.
 *
 * Renovação sem o visitante perceber: todo dia às 3h (Brasília) o próprio servidor relê o Drive em
 * segundo plano e troca o conteúdo do cache. Se por algum motivo a renovação não tiver rodado (ex.:
 * servidor dormindo), o primeiro visitante recebe a versão anterior na hora e a leitura nova acontece
 * por trás. Só se espera pelo Drive quando não há nada no cache (logo após um deploy) ou quando o admin
 * clica em "Recarregar do Drive" (GET /api/galeria-drive?atualizar=1).
 */
const HORA_RENOVACAO_UTC = 6 // 3h em Brasília (UTC-3, sem horário de verão desde 2019)

/** Próximo instante de renovação (3h de Brasília) depois de `agora`. */
export function proximaRenovacao(agora: number): number {
  const d = new Date(agora)
  const alvo = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), HORA_RENOVACAO_UTC)
  return alvo > agora ? alvo : alvo + 24 * 60 * 60 * 1000
}

// O Next empacota este arquivo duas vezes: uma cópia para as rotas de API (onde fica o botão
// "Recarregar do Drive") e outra para as páginas (/galeria). Variáveis do módulo seriam dois caches
// separados, e limpar um não limparia o da página pública. Por isso o estado vive em globalThis,
// compartilhado pelas duas cópias dentro do mesmo processo.
type EstadoCache = {
  cache: Map<string, { valor: unknown; ate: number }>
  emAndamento: Map<string, Promise<unknown>>
  leitores: Map<string, () => Promise<unknown>>
}
const g = globalThis as { __galeriaDriveCache?: EstadoCache }
const estado = g.__galeriaDriveCache ??= { cache: new Map(), emAndamento: new Map(), leitores: new Map() }
const { cache, emAndamento, leitores } = estado

/** Lê de novo (uma leitura por chave por vez) e só troca o cache se a leitura der certo. */
function reler<T>(chave: string, ler: () => Promise<T>): Promise<T> {
  const pendente = emAndamento.get(chave)
  if (pendente) return pendente as Promise<T>
  const leitura = ler()
    .then(valor => { cache.set(chave, { valor, ate: proximaRenovacao(Date.now()) }); return valor })
    .finally(() => { emAndamento.delete(chave) })
  emAndamento.set(chave, leitura)
  return leitura
}

async function comCache<T>(chave: string, ler: () => Promise<T>): Promise<T> {
  leitores.set(chave, ler)
  agendarRenovacaoDiaria()
  const atual = cache.get(chave)
  if (atual) {
    // Vencido: entrega o que já tem e renova por trás (falha mantém a versão anterior)
    if (Date.now() >= atual.ate) reler(chave, ler).catch(e => console.error('[galeria] renovação falhou', e?.message))
    return atual.valor as T
  }
  return reler(chave, ler)
}

/** Relê tudo o que está em cache. Chamado pelo agendamento das 3h. */
export async function renovarCacheDrive(): Promise<void> {
  await Promise.allSettled([...leitores].map(([chave, ler]) =>
    reler(chave, ler).catch(e => { console.error('[galeria] renovação das 3h falhou', e?.message); throw e })))
}

function agendarRenovacaoDiaria(): void {
  const g = globalThis as { __galeriaRenovacao?: boolean }
  if (g.__galeriaRenovacao || process.env.VITEST) return
  g.__galeriaRenovacao = true
  const agendar = () => {
    const timer = setTimeout(() => { void renovarCacheDrive().finally(agendar) }, proximaRenovacao(Date.now()) - Date.now())
    timer.unref?.()
  }
  agendar()
}

/** Esvazia o cache (botão de recarregar do admin e testes). */
export function limparCacheDrive(): void {
  cache.clear()
}

/** Lê somente a pasta pública e suas subpastas imediatas; nenhuma permissão de escrita é solicitada. */
async function lerGaleria(): Promise<DriveAlbum[]> {
  const rootId = folderIdFromEnv()
  const folders = (await listFolder(rootId)).filter(entry => entry.isFolder)
  const albums = await Promise.all(folders.map(async folder => photosToAlbum(folder, await listFolder(folder.id))))
  return albums.filter((album): album is DriveAlbum => album !== null)
}

/** Galeria com cache renovado diariamente às 3h (Brasília). Use `{ atualizar: true }` quando o dado precisar estar fresco (admin). */
export async function getGoogleDriveGallery(opts?: { atualizar?: boolean }): Promise<DriveAlbum[]> {
  const chave = `galeria:${folderIdFromEnv()}`
  if (opts?.atualizar) cache.delete(chave)
  return comCache(chave, lerGaleria)
}

export async function getGoogleDriveGalleryFolderName(): Promise<string> {
  return comCache(`nome:${folderIdFromEnv()}`, lerNomePasta)
}

async function lerNomePasta(): Promise<string> {
  const html = await folderPage(folderIdFromEnv())
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
  const name = decodeHtml((title || heading || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
  return name.replace(/\s*-\s*Google Drive\s*$/i, '') || 'Pasta pública do Google Drive'
}
