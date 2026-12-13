export const revalidate = 300

import { NextRequest, NextResponse } from 'next/server'
import { apiError } from '@/lib/apiError'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidPlaylistUrl } from '@/lib/validators'

export async function GET() {
  const playlists = await prisma.playlist.findMany({
    where: { ativo: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  return NextResponse.json(playlists)
}

export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'louvor')
  if (!auth.ok) return auth.response

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const body = parsed.data

  const { titulo, url } = body
  if (typeof titulo !== 'string' || !titulo.trim()) return NextResponse.json({ error: 'Título é obrigatório.' }, { status: 400 })
  if (typeof url !== 'string' || !url.trim()) return NextResponse.json({ error: 'URL é obrigatória.' }, { status: 400 })
  if (!isValidPlaylistUrl(url))
    return NextResponse.json({ error: 'URL inválida. Use Spotify ou YouTube.' }, { status: 400 })

  // Tipo pelo HOST (validado), não por trecho do texto da URL
  const host = new URL(url.trim()).hostname
  const tipo = host.endsWith('spotify.com') ? 'spotify'
    : (host.endsWith('youtube.com') || host === 'youtu.be' || host === 'www.youtu.be') ? 'youtube'
    : 'outro'

  const playlist = await prisma.playlist.create({
    data: {
      titulo: titulo.trim().slice(0, 200),
      url: url.trim().slice(0, 500),
      tipo,
      ativo: true,
    }
  })
  return NextResponse.json(playlist)
}
