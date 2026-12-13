import { NextResponse } from 'next/server'

/** Retorna um erro 500 genérico; os detalhes ficam só no log do servidor. */
export function apiError(e: any, context: string): NextResponse {
  const message = e?.message || 'Erro desconhecido'
  const code    = e?.code    || null
  const meta    = e?.meta    ? JSON.stringify(e.meta) : null

  // Log no servidor
  console.error(`[${context}]`, message, code, meta)

  return NextResponse.json(
    { error: 'Erro interno no servidor.' },
    { status: 500 }
  )
}
