import { NextRequest, NextResponse } from 'next/server'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid, isValidInstagramPostUrl, isValidVideoUrl } from '@/lib/validators'
import { cleanRich } from '@/lib/richtext'
import { camposDoArtigo, slugLivre } from '@/lib/palavraArtigo'
import { idsDeImagens } from '@/lib/artigo'

type Params = Promise<{ id: string }>

/** Uma palavra completa (com o texto do artigo), para a tela de edição. */
export async function GET(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'palavras')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })
  const palavra = await prisma.palavra.findUnique({ where: { id } })
  if (!palavra) return NextResponse.json({ error: 'Palavra não encontrada.' }, { status: 404 })
  return NextResponse.json(palavra, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'palavras')
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const body = parsed.data

  if (!body.titulo?.trim()) return NextResponse.json({ error: 'Título é obrigatório.' }, { status: 400 })

  const data: any = {
    titulo:    body.titulo.trim().slice(0, 200),
    descricao: cleanRich(body.descricao),
    pregador:  body.pregador?.trim().slice(0, 100) || null,
    publicado: typeof body.publicado === 'boolean' ? body.publicado : true,
    videoUrl:  null,
  }
  const mediaUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim() : ''
  if (mediaUrl) {
    if (!isValidVideoUrl(mediaUrl) && !isValidInstagramPostUrl(mediaUrl))
      return NextResponse.json({ error: 'Link inválido. Use um vídeo do YouTube/Vimeo ou uma publicação/reel do Instagram.' }, { status: 400 })
    data.videoUrl = mediaUrl.slice(0, 500)
  }
  if (body.data) {
    const d = new Date(body.data)
    if (!isNaN(d.getTime())) data.data = d
  }

  if (body.tipo === 'artigo') {
    const campos = camposDoArtigo(body)
    if (!campos.ok) return NextResponse.json({ error: campos.error }, { status: 400 })
    // O endereço não muda ao editar o título: links já compartilhados continuam valendo.
    const atual = await prisma.palavra.findUnique({ where: { id }, select: { slug: true } })
    Object.assign(data, campos.data, atual?.slug ? {} : { slug: await slugLivre(data.titulo) })
  }

  try {
    const palavra = await prisma.palavra.update({ where: { id }, data })
    return NextResponse.json(palavra)
  } catch {
    return NextResponse.json({ error: 'Palavra não encontrada.' }, { status: 404 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'palavras')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    const excluida = await prisma.palavra.delete({ where: { id } })
    await excluirImagensSemUso(idsDeImagens(excluida?.conteudo, excluida?.capaUrl))
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Palavra não encontrada.' }, { status: 404 })
  }
}

/** Apaga as imagens do artigo excluído, menos as que outro artigo ainda usa. Falha aqui não desfaz a exclusão. */
async function excluirImagensSemUso(ids: string[]) {
  for (const id of ids) {
    try {
      const emUso = await prisma.palavra.count({ where: { OR: [{ conteudo: { contains: id } }, { capaUrl: { contains: id } }] } })
      if (!emUso) await prisma.palavraImagem.deleteMany({ where: { id } })
    } catch (e) { console.error('[palavras] imagem não excluída', id, e) }
  }
}
