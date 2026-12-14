import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { parseJson } from '@/lib/parseJson'
import { prisma } from '@/lib/prisma'
import { safeImageSrc } from '@/lib/safeUrl'

export async function GET(req: NextRequest) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const p = await prisma.linksPerfil.findUnique({ where: { id: 'singleton' } })
  return NextResponse.json({ nome: p?.nome ?? '', frase: p?.frase ?? '', fotoUrl: p?.fotoUrl ?? '', splashUrl: p?.splashUrl ?? '' })
}

export async function PUT(req: NextRequest) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const { nome, frase, fotoUrl, splashUrl } = parsed.data as Record<string, unknown>

  const foto = typeof fotoUrl === 'string' ? fotoUrl.trim() : ''
  if (foto && !safeImageSrc(foto)) return NextResponse.json({ error: 'A foto deve ser uma URL https.' }, { status: 400 })
  const splash = typeof splashUrl === 'string' ? splashUrl.trim() : ''
  if (splash && !safeImageSrc(splash)) return NextResponse.json({ error: 'A imagem da splash deve ser uma URL https.' }, { status: 400 })
  const data = {
    nome: typeof nome === 'string' ? nome.trim().slice(0, 80) || null : null,
    frase: typeof frase === 'string' ? frase.trim().slice(0, 200) || null : null,
    fotoUrl: foto || null,
    splashUrl: splash || null,
  }
  await prisma.linksPerfil.upsert({ where: { id: 'singleton' }, create: { id: 'singleton', ...data }, update: data })
  return NextResponse.json({ ok: true })
}
