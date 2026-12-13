// "Hoje" sempre no horário de Brasília (America/Sao_Paulo, UTC-3).
// As datas dos eventos são guardadas como "YYYY-MM-DD" à meia-noite UTC; por isso "hoje" também é
// a meia-noite UTC da data de Brasília, e a comparação funciona igual no servidor (UTC) e no navegador.

/** Data de hoje em Brasília no formato YYYY-MM-DD. */
export function hojeBrasiliaISO(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora)
}

/** Meia-noite UTC da data de hoje em Brasília (mesmo formato em que os eventos são gravados). */
export function hojeBrasilia(agora: Date = new Date()): Date {
  return new Date(hojeBrasiliaISO(agora) + 'T00:00:00.000Z')
}
