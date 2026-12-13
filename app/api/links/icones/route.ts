import { NextRequest, NextResponse } from 'next/server'
import { requirePermissao } from '@/lib/apiAuth'

// Busca de ícones no Iconify feita no servidor (o CSP do site bloqueia chamadas diretas do navegador).
export async function GET(req: NextRequest) {
  const auth = await requirePermissao(req, 'links')
  if (!auth.ok) return auth.response
  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 40)
  if (q.length < 2) return NextResponse.json({ icons: [] })
  try {
    const r = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=48`, {
      signal: AbortSignal.timeout(6000),
    })
    if (!r.ok) throw new Error('iconify')
    const d = await r.json()
    const icons = Array.isArray(d.icons) ? d.icons.filter((i: unknown) => typeof i === 'string' && /^[a-z0-9-]+:[a-z0-9-]+$/.test(i)) : []
    return NextResponse.json({ icons })
  } catch {
    return NextResponse.json({ error: 'Não foi possível buscar ícones agora.' }, { status: 502 })
  }
}
