import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rateLimit'
import { getClientIP } from '@/lib/apiAuth'
import { prisma } from '@/lib/prisma'
import { richToText } from '@/lib/richtext'
import { hojeBrasilia } from '@/lib/domain/hoje'

/** Extrai hora e minuto de "19:30", "19h30" ou "19h"; valores inválidos viram 0. */
function horaMinuto(horario: string): [number, number] {
  const mt = horario.match(/(\d{1,2})\s*(?:[:h]\s*(\d{2}))?/)
  const h = mt ? Math.min(23, parseInt(mt[1], 10)) : 0
  const m = mt?.[2] ? Math.min(59, parseInt(mt[2], 10)) : 0
  return [h, m]
}

function toIcal(date: Date, horario: string): string {
  const [h, m] = horaMinuto(horario)
  const d = new Date(date)
  d.setUTCHours((h || 0) + 3, m || 0, 0, 0) // BRT → UTC
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function escapeIcal(str: string): string {
  return str.replace(/\r\n?/g, '\n').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export async function GET(req: NextRequest) {
  // Rate limit: 30 requisições por IP a cada 5 minutos
  const ip = getClientIP(req)
  if (!rateLimit(`agenda-ics:${ip}`, 30, 5 * 60 * 1000)) {
    return NextResponse.json({ error: 'Muitas requisições.' }, { status: 429 })
  }

  const hoje = hojeBrasilia()
  const seisM = new Date(); seisM.setMonth(seisM.getMonth() + 6)

  const eventos = await prisma.evento.findMany({
    where: { data: { gte: hoje, lte: seisM } },
    include: { categoria: { select: { nome: true } } },
    orderBy: { data: 'asc' },
    take: 500,
  })

  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CCCN//Agenda//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Agenda CCCN',
    'X-WR-TIMEZONE:America/Sao_Paulo',
    ...eventos.map(ev => {
      const dtstart = toIcal(ev.data, ev.horario)
      const [h, m] = horaMinuto(ev.horario)
      // Sem data/hora final: mantém o padrão de 2h de duração.
      let fim = new Date(ev.data)
      fim.setUTCHours((h || 0) + 3 + 2, m || 0, 0, 0)
      if (ev.dataFim || ev.horarioFim) {
        const [fh, fm] = ev.horarioFim ? horaMinuto(ev.horarioFim) : [h, m]
        fim = new Date(ev.dataFim ?? ev.data)
        fim.setUTCHours(fh + 3, fm, 0, 0)
        if (fim.getTime() <= new Date(ev.data).setUTCHours(h + 3, m, 0, 0)) {
          fim = new Date(ev.data); fim.setUTCHours((h || 0) + 3 + 2, m || 0, 0, 0)
        }
      }
      const dtend = fim.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
      return [
        'BEGIN:VEVENT',
        `UID:${ev.id}@cccn`,
        `DTSTART:${dtstart}`,
        `DTEND:${dtend}`,
        `SUMMARY:${escapeIcal(ev.titulo)}`,
        ev.descricao ? `DESCRIPTION:${escapeIcal(richToText(ev.descricao))}` : '',
        ev.categoria?.nome ? `CATEGORIES:${escapeIcal(ev.categoria.nome)}` : '',
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
        'END:VEVENT',
      ].filter(Boolean).join('\r\n')
    }),
    'END:VCALENDAR',
  ]

  return new NextResponse(linhas.join('\r\n'), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="agenda-cccn.ics"',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
