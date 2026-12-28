import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { detectMime } from '@/lib/imagem'

const MAX_BYTES = 3 * 1024 * 1024
const MAX_FOTOS = 40

export async function GET() {
  const fotos = await prisma.historiaFoto.findMany({
    select: { id: true, legenda: true, ano: true, ordem: true },
    orderBy: [{ ordem: 'asc' }, { createdAt: 'asc' }],
  })
  return NextResponse.json(fotos)
}

export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'galeria')
  if (!auth.ok) return auth.response

  // Recusa antes de ler o corpo: req.formData() carrega tudo na memória
  const cl = Number(req.headers.get('content-length') || 0)
  if (cl > MAX_BYTES + 64 * 1024) return NextResponse.json({ error: 'Imagem acima de 3 MB.' }, { status: 413 })

  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Envio inválido.' }, { status: 400 }) }
  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Arquivo ausente.' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Imagem acima de 3 MB.' }, { status: 413 })

  const buf = Buffer.from(await file.arrayBuffer())
  const mime = detectMime(buf)
  if (!mime) return NextResponse.json({ error: 'Use JPG, PNG ou WebP.' }, { status: 400 })

  if ((await prisma.historiaFoto.count()) >= MAX_FOTOS)
    return NextResponse.json({ error: `Limite de ${MAX_FOTOS} fotos atingido.` }, { status: 400 })

  const ultima = await prisma.historiaFoto.aggregate({ _max: { ordem: true } })
  const foto = await prisma.historiaFoto.create({
    data: { mime, dados: buf, ordem: (ultima._max.ordem ?? 0) + 1 },
    select: { id: true, legenda: true, ano: true, ordem: true },
  })
  return NextResponse.json(foto)
}
