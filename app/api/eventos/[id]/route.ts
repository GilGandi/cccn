import { NextRequest, NextResponse } from 'next/server'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'
import { cleanRich } from '@/lib/richtext'
import { validarFim } from '@/lib/domain/agendaFim'

type Params = Promise<{ id: string }>

export async function PUT(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'agenda')
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const body = parsed.data

  const { titulo, descricao, data, horario, categoriaId } = body

  if (typeof titulo !== 'string' || !titulo.trim()) return NextResponse.json({ error: 'Título é obrigatório.' }, { status: 400 })
  if (typeof horario !== 'string' || !horario.trim() || !/^\d{1,2}:\d{2}$/.test(horario.trim())) return NextResponse.json({ error: 'Horário é obrigatório.' }, { status: 400 })

  const dataObj = new Date(data)
  if (!data || isNaN(dataObj.getTime())) return NextResponse.json({ error: 'Data inválida.' }, { status: 400 })

  const fim = validarFim(dataObj, horario.trim(), body.dataFim, body.horarioFim)
  if (!fim.ok) return NextResponse.json({ error: fim.error }, { status: 400 })

  // Valida categoriaId se enviada
  if (categoriaId && !isValidCuid(categoriaId))
    return NextResponse.json({ error: 'Categoria inválida.' }, { status: 400 })

  try {
    const evento = await prisma.evento.update({
      where: { id },
      data: {
        titulo:      titulo.trim().slice(0, 200),
        descricao:   cleanRich(descricao),
        data:        dataObj,
        horario:     horario.trim().slice(0, 20),
        ...(body.dataFim === undefined && body.horarioFim === undefined ? {} : {
          dataFim:    fim.dias === null ? null : new Date(dataObj.getTime() + fim.dias * 86400000),
          horarioFim: fim.horarioFim,
        }),
        categoriaId: categoriaId || null,
      },
      include: { categoria: true },
    })
    return NextResponse.json(evento)
  } catch {
    return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Params }) {
  const auth = await requirePermissao(req, 'agenda')
  if (!auth.ok) return auth.response
  const { id } = await params
  if (!isValidCuid(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    await prisma.evento.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Evento não encontrado.' }, { status: 404 })
  }
}
