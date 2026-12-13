// Envio de e-mail via Resend (API HTTP, sem dependência extra).
// Variáveis: RESEND_API_KEY e MAIL_FROM (ex.: "CCCN <nao-responder@seudominio.com>").
export async function enviarEmail(para: string, assunto: string, html: string, texto: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  const from = process.env.MAIL_FROM
  if (!key || !from) { console.error('[mail] RESEND_API_KEY/MAIL_FROM não configurados'); return false }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [para], subject: assunto, html, text: texto }),
      signal: AbortSignal.timeout(10000),
    })
    if (!r.ok) console.error('[mail] Resend respondeu', r.status)
    return r.ok
  } catch (e: any) {
    console.error('[mail] falha ao enviar', e?.message)
    return false
  }
}
