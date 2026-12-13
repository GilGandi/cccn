import { NextRequest, NextResponse } from 'next/server'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid, isValidPlaylistUrl } from '@/lib/validators'

type Params = Promise<{ id: string }>

export async function PUT(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'louvor')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const body = parsed.data

  const data: any = {}
  if (typeof body.titulo === 'string') data.titulo = body.titulo.trim().slice(0, 200)
  if (typeof body.url === 'string') {
    const url = body.url.trim()
    if (url && !isValidPlaylistUrl(url))
      return NextResponse.json({ error: 'URL de playlist inválida. Use Spotify ou YouTube.' }, { status: 400 })
    data.url = url
    if (url) {
      const host = new URL(url).hostname
      data.tipo = host.endsWith('spotify.com') ? 'spotify'
        : (host.endsWith('youtube.com') || host === 'youtu.be' || host === 'www.youtu.be') ? 'youtube' : 'outro'
    }
  }
  if (typeof body.ativo === 'boolean') data.ativo = body.ativo

  if (Object.keys(data).length === 0)
    return NextResponse.json({ error: 'Nenhum campo válido.' }, { status: 400 })

  try {
    const p = await prisma.playlist.update({ where: { id }, data })
    return NextResponse.json(p)
  } catch {
    return NextResponse.json({ error: 'Playlist não encontrada.' }, { status: 404 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'louvor')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    await prisma.playlist.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Playlist não encontrada.' }, { status: 404 })
  }
}
