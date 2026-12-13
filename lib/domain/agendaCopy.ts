// Regras puras para copiar a agenda de um mês para outro.
// Datas trabalhadas sempre em UTC (o sistema guarda "YYYY-MM-DD" como meia-noite UTC).

export type Modo = 'SEMANAL' | 'NTH' | 'ULTIMA' | 'DIA_MES' | 'MANUAL'

export type Padrao = {
  modo: Modo
  diaSemana: number // 0 = domingo … 6 = sábado
  ordem: number // 1..5 (usado em NTH)
  diaMes: number // 1..31 (usado em DIA_MES)
}

export type EventoBase = { id: string; titulo: string; horario: string; categoriaId?: string | null; data: string }

export type Serie = { eventos: EventoBase[]; padrao: Padrao }

const pad = (n: number) => String(n).padStart(2, '0')
export const fmt = (ano: number, mes: number, dia: number) => `${ano}-${pad(mes)}-${pad(dia)}` // mes 1..12

export function parseIso(iso: string): { ano: number; mes: number; dia: number } {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return { ano: a, mes: m, dia: d }
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

export function diaSemana(iso: string): number {
  const { ano, mes, dia } = parseIso(iso)
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()
}

/** Todas as datas do mês (1..12) que caem no dia da semana informado. */
export function ocorrenciasNoMes(ano: number, mes: number, dow: number): string[] {
  const out: string[] = []
  for (let d = 1; d <= diasNoMes(ano, mes); d++) {
    if (new Date(Date.UTC(ano, mes - 1, d)).getUTCDay() === dow) out.push(fmt(ano, mes, d))
  }
  return out
}

/** Posição (1..5) da data entre as ocorrências do mesmo dia da semana, e se é a última. */
export function posicaoNoMes(iso: string): { ordem: number; ultima: boolean } {
  const { ano, mes, dia } = parseIso(iso)
  return { ordem: Math.ceil(dia / 7), ultima: dia + 7 > diasNoMes(ano, mes) }
}

/** Padrão de um evento isolado. A última ocorrência (4ª ou 5ª) vira "última"; 1ª–3ª viram "n-ésima". */
export function padraoDeData(iso: string): Padrao {
  const { dia } = parseIso(iso)
  const { ordem, ultima } = posicaoNoMes(iso)
  return {
    modo: ultima && ordem >= 4 ? 'ULTIMA' : 'NTH',
    diaSemana: diaSemana(iso),
    ordem,
    diaMes: dia,
  }
}

/** Datas (YYYY-MM-DD) do mês de destino geradas por um padrão. */
export function aplicarPadrao(p: Padrao, ano: number, mes: number): string[] {
  const ocs = ocorrenciasNoMes(ano, mes, p.diaSemana)
  switch (p.modo) {
    case 'SEMANAL': return ocs
    case 'ULTIMA': return ocs.length ? [ocs[ocs.length - 1]] : []
    case 'NTH': return ocs[p.ordem - 1] ? [ocs[p.ordem - 1]] : [] // ex.: 5ª quarta inexistente
    case 'DIA_MES': return [fmt(ano, mes, Math.min(p.diaMes, diasNoMes(ano, mes)))] // 31 → último dia
    default: return []
  }
}

const chave = (e: EventoBase) =>
  `${e.titulo.trim().toLowerCase()}|${e.horario.trim()}|${e.categoriaId ?? ''}`

/**
 * Agrupa os eventos do mês de origem em "séries" (mesmo título + horário + categoria) e detecta o padrão:
 *  - série que cobre TODAS as ocorrências de um dia da semana (≥3) → SEMANAL (uma linha, várias datas);
 *  - caso contrário cada evento vira uma linha com seu padrão (n-ésima ou última do dia da semana).
 */
export function detectarSeries(eventos: EventoBase[], ano: number, mes: number): Serie[] {
  const grupos = new Map<string, EventoBase[]>()
  for (const e of [...eventos].sort((a, b) => a.data.localeCompare(b.data))) {
    const k = chave(e)
    grupos.set(k, [...(grupos.get(k) ?? []), e])
  }
  const out: Serie[] = []
  for (const lista of grupos.values()) {
    const dows = new Set(lista.map(e => diaSemana(e.data)))
    if (lista.length >= 3 && dows.size === 1) {
      const dow = [...dows][0]
      const datas = new Set(lista.map(e => e.data.slice(0, 10)))
      const todas = ocorrenciasNoMes(ano, mes, dow)
      if (todas.length === datas.size && todas.every(d => datas.has(d))) {
        out.push({ eventos: lista, padrao: { modo: 'SEMANAL', diaSemana: dow, ordem: 1, diaMes: parseIso(lista[0].data).dia } })
        continue
      }
    }
    for (const e of lista) out.push({ eventos: [e], padrao: padraoDeData(e.data) })
  }
  return out.sort((a, b) => a.eventos[0].data.localeCompare(b.eventos[0].data))
}

export const normalizarTitulo = (t: string) => t.trim().toLowerCase()

/** Já existe evento igual (mesmo título, data e horário) no destino? */
export function ehDuplicado(
  existentes: { titulo: string; data: string; horario: string }[],
  titulo: string, data: string, horario: string,
): boolean {
  return existentes.some(x =>
    normalizarTitulo(x.titulo) === normalizarTitulo(titulo) &&
    x.data.slice(0, 10) === data && x.horario.trim() === horario.trim())
}

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const ORD = ['', '1ª', '2ª', '3ª', '4ª', '5ª']
const feminino = (dow: number) => dow !== 0 && dow !== 6 // "segunda"… são femininos; domingo/sábado masculinos

export function descreverPadrao(p: Padrao): string {
  const dia = NOMES_DIA[p.diaSemana]
  const fem = feminino(p.diaSemana)
  switch (p.modo) {
    case 'SEMANAL': return `Toda ${dia}`.replace('Toda domingo', 'Todo domingo').replace('Toda sábado', 'Todo sábado')
    case 'ULTIMA': return `${fem ? 'Última' : 'Último'} ${dia} do mês`
    case 'NTH': return `${fem ? ORD[p.ordem] : ORD[p.ordem].replace('ª', 'º')} ${dia} do mês`
    case 'DIA_MES': return `Todo dia ${p.diaMes}`
    default: return 'Datas escolhidas manualmente'
  }
}
