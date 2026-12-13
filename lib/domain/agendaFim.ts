// Data e hora final opcionais da agenda. Sem elas, o evento se comporta como sempre.
const HORA = /^\d{1,2}:\d{2}$/
const ISO = /^\d{4}-\d{2}-\d{2}/

export function somarDias(d: Date, dias: number): Date {
  return new Date(d.getTime() + dias * 86400000)
}

export type Fim = { ok: true; dias: number | null; horarioFim: string | null } | { ok: false; error: string }

/** dias = distância (em dias) entre data inicial e final; null quando não há data final. */
export function validarFim(data: Date, horario: string, dataFimRaw: unknown, horarioFimRaw: unknown): Fim {
  let dias: number | null = null
  if (dataFimRaw !== undefined && dataFimRaw !== null && dataFimRaw !== '') {
    if (typeof dataFimRaw !== 'string' || !ISO.test(dataFimRaw)) return { ok: false, error: 'Data final inválida.' }
    const f = new Date(dataFimRaw.slice(0, 10))
    if (isNaN(f.getTime())) return { ok: false, error: 'Data final inválida.' }
    dias = Math.round((f.getTime() - new Date(data.toISOString().slice(0, 10)).getTime()) / 86400000)
    if (dias < 0) return { ok: false, error: 'A data final não pode ser anterior à data inicial.' }
  }
  let horarioFim: string | null = null
  if (horarioFimRaw !== undefined && horarioFimRaw !== null && horarioFimRaw !== '') {
    if (typeof horarioFimRaw !== 'string' || !HORA.test(horarioFimRaw.trim())) return { ok: false, error: 'Horário final inválido.' }
    horarioFim = horarioFimRaw.trim().slice(0, 20)
    if ((dias ?? 0) === 0) {
      const min = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }
      if (HORA.test(horario) && min(horarioFim) <= min(horario))
        return { ok: false, error: 'O horário final deve ser depois do inicial.' }
    }
  }
  return { ok: true, dias, horarioFim }
}

/** Texto "19:00 – 21:00" / "19:00" para exibição; dataFim só aparece se for outro dia. */
export function textoHorario(horario: string, horarioFim?: string | null): string {
  return horarioFim ? `${horario} – ${horarioFim}` : horario
}

export function mesmoDia(a: string | Date, b: string | Date): boolean {
  return new Date(a).toISOString().slice(0, 10) === new Date(b).toISOString().slice(0, 10)
}
