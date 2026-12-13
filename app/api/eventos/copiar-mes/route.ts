import { NextRequest, NextResponse } from 'next/server'
import { parseJson } from '@/lib/parseJson'
import { requirePermissao } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { isValidCuid } from '@/lib/validators'
import { cleanRich } from '@/lib/richtext'
import { ehDuplicado } from '@/lib/domain/agendaCopy'
import { somarDias } from '@/lib/domain/agendaFim'

const MAX_DATAS = 300
const MAX_ITENS = 100
const ISO = /^\d{4}-\d{2}-\d{2}$/

// Copia eventos escolhidos para as datas escolhidas. Os dados do evento vêm do banco (não do cliente);
// o cliente só informa quais eventos e para quais datas.
export async function POST(req: NextRequest) {
  const auth = await requirePermissao(req, 'agenda')
  if (!auth.ok) return auth.response

  const parsed = await parseJson(req)
  if (!parsed.ok) return parsed.response
  const itens = parsed.data?.itens
  if (!Array.isArray(itens) || itens.length === 0)
    return NextResponse.json({ error: 'Nada selecionado para copiar.' }, { status: 400 })

  if (itens.length > MAX_ITENS) return NextResponse.json({ error: 'Itens demais.' }, { status: 400 })
  let total = 0
  for (const it of itens) {
    if (!it || !isValidCuid(it.eventoId) || !Array.isArray(it.datas))
      return NextResponse.json({ error: 'Item inválido.' }, { status: 400 })
    for (const d of it.datas) {
      if (typeof d !== 'string' || !ISO.test(d) || isNaN(new Date(d).getTime()) || new Date(d).toISOString().slice(0, 10) !== d || +d.slice(0, 4) < 2000 || +d.slice(0, 4) > 2100)
        return NextResponse.json({ error: `Data inválida: ${String(d).slice(0, 20)}` }, { status: 400 })
      total++
    }
  }
  if (total === 0 || total > MAX_DATAS)
    return NextResponse.json({ error: `Informe entre 1 e ${MAX_DATAS} datas.` }, { status: 400 })

  const origem = await prisma.evento.findMany({ where: { id: { in: itens.map((i: any) => i.eventoId) } } })
  const porId = new Map(origem.map(e => [e.id, e]))

  // Duplicidade: compara com o que já existe nas datas de destino (e entre as próprias cópias)
  const todas = itens.flatMap((i: any) => i.datas as string[]).sort()
  const existentes = await prisma.evento.findMany({
    where: { data: { gte: new Date(todas[0]), lte: new Date(todas[todas.length - 1]) } },
    select: { titulo: true, data: true, horario: true },
  })
  const vistos = existentes.map(e => ({ titulo: e.titulo, data: e.data.toISOString(), horario: e.horario }))

  const criar: any[] = []
  let ignorados = 0
  for (const it of itens) {
    const ev = porId.get(it.eventoId)
    if (!ev) continue
    for (const d of new Set<string>(it.datas)) {
      if (ehDuplicado(vistos, ev.titulo, d, ev.horario)) { ignorados++; continue }
      vistos.push({ titulo: ev.titulo, data: d, horario: ev.horario })
      criar.push({
        titulo: ev.titulo, descricao: cleanRich(ev.descricao), data: new Date(d), horario: ev.horario,
        // Mantém a duração: data final fica a N dias da nova data inicial.
        dataFim: ev.dataFim ? somarDias(new Date(d), Math.round((ev.dataFim.getTime() - ev.data.getTime()) / 86400000)) : null,
        horarioFim: ev.horarioFim,
        categoriaId: ev.categoriaId, destaque: ev.destaque,
        // Cada cópia é um evento avulso; a recorrência já foi expandida em datas.
        recorrencia: 'NENHUMA' as const, recorrenciaFim: null,
      })
    }
  }

  if (criar.length) await prisma.evento.createMany({ data: criar })
  return NextResponse.json({ criados: criar.length, ignorados })
}
