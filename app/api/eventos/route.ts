export const revalidate = 60

import { NextRequest, NextResponse } from 'next/server'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'
import { gerarOcorrencias } from '@/lib/domain/rules'
import { cleanRich } from '@/lib/richtext'
import { hojeBrasilia } from '@/lib/domain/hoje'
import { validarFim, somarDias } from '@/lib/domain/agendaFim'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const todos = searchParams.get('todos') === 'true'

  const where = todos ? {} : (() => {
    const hoje = hojeBrasilia()
    const seisM = new Date()
    seisM.setMonth(seisM.getMonth() + 6)
    return { data: { gte: hoje, lte: seisM } }
  })()

  const eventos = await prisma.evento.findMany({
    where,
    include: { categoria: true },
    orderBy: { data: 'asc' },
    take: 500,
  })
  return NextResponse.json(eventos)
}

// gerarOcorrencias moved to lib/domain/rules

const RECORRENCIAS = ['NENHUMA','SEMANAL','QUINZENAL','MENSAL']

export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'agenda')
  if (!auth.ok) return auth.response

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const body = parsed.data

  const { titulo, descricao, data, horario, categoriaId, recorrencia, recorrenciaFim } = body

  if (typeof titulo !== 'string' || !titulo.trim()) return NextResponse.json({ error: 'Título é obrigatório.' }, { status: 400 })
  if (typeof horario !== 'string' || !horario.trim() || !/^\d{1,2}:\d{2}$/.test(horario.trim())) return NextResponse.json({ error: 'Horário é obrigatório.' }, { status: 400 })

  const dataObj = new Date(data)
  if (!data || isNaN(dataObj.getTime())) return NextResponse.json({ error: 'Data inválida.' }, { status: 400 })

  const fim = validarFim(dataObj, horario.trim(), body.dataFim, body.horarioFim)
  if (!fim.ok) return NextResponse.json({ error: fim.error }, { status: 400 })

  // Validar categoria se enviada
  if (categoriaId && !isValidCuid(categoriaId))
    return NextResponse.json({ error: 'Categoria inválida.' }, { status: 400 })

  // Validar recorrência
  const rec = recorrencia && RECORRENCIAS.includes(recorrencia) ? recorrencia : 'NENHUMA'
  const recFim = recorrenciaFim ? new Date(recorrenciaFim) : null
  if (recFim && isNaN(recFim.getTime()))
    return NextResponse.json({ error: 'Data de fim da recorrência inválida.' }, { status: 400 })

  const datas = gerarOcorrencias(dataObj, rec, recFim)

  const criados = await prisma.$transaction(
    datas.map(d => prisma.evento.create({
      data: {
        titulo:         titulo.trim().slice(0, 200),
        descricao:      cleanRich(descricao),
        data:           d,
        horario:        horario.trim().slice(0, 20),
        dataFim:        fim.dias === null ? null : somarDias(d, fim.dias),
        horarioFim:     fim.horarioFim,
        categoriaId:    categoriaId || null,
        recorrencia:    rec as any,
        recorrenciaFim: recFim,
      },
    }))
  )

  return NextResponse.json({ criados: criados.length })
}
