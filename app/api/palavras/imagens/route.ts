import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { detectMime } from '@/lib/imagem'

const MAX_BYTES = 3 * 1024 * 1024
const MAX_IMAGENS = 500

export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'palavras')
  if (!auth.ok) return auth.response

  // Recusa antes de ler o corpo: req.formData() carrega tudo na memória
  const cl = Number(req.headers.get('content-length') || 0)
  if (cl > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: 'Imagem acima de 3 MB.' }, { status: 413 })

  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 }) }
  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Arquivo ausente.' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Imagem acima de 3 MB.' }, { status: 413 })

  const dados = Buffer.from(await file.arrayBuffer())
  const mime = detectMime(dados)
  if (!mime) return NextResponse.json({ error: 'Use JPG, PNG ou WebP.' }, { status: 400 })

  if ((await prisma.palavraImagem.count()) >= MAX_IMAGENS)
    return NextResponse.json({ error: `Limite de ${MAX_IMAGENS} imagens atingido.` }, { status: 400 })

  const { id } = await prisma.palavraImagem.create({ data: { mime, dados }, select: { id: true } })
  return NextResponse.json({ url: `/api/palavras/imagens/${id}` })
}
