// Utilitários compartilhados pelos testes de rotas da API.
// Prisma é totalmente simulado (nenhum banco é usado) e a autenticação é controlada por `loginAs`.
import { vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

type Fn = ReturnType<typeof vi.fn>

/** Cria um Prisma falso: qualquer `prisma.modelo.metodo` vira um vi.fn() que devolve undefined. */
function createPrismaMock() {
  const models = new Map<string, Record<string, Fn>>()
  const methods = (model: string) => {
    let m = models.get(model)
    if (!m) {
      m = new Proxy({} as Record<string, Fn>, {
        get(target, method: string) {
          if (!(method in target)) target[method] = vi.fn()
          return target[method]
        },
      })
      models.set(model, m)
    }
    return m
  }
  const transaction = vi.fn(async (arg: unknown) =>
    Array.isArray(arg) ? Promise.all(arg) : (arg as (tx: unknown) => unknown)(proxy))
  const proxy: any = new Proxy({}, {
    get(_t, prop: string) {
      if (prop === '$transaction') return transaction
      if (prop === 'then') return undefined
      return methods(prop)
    },
  })
  return proxy
}

export const prisma = createPrismaMock()

export type Role = 'SUPERADMIN' | 'ADMIN' | 'EDITOR'
export interface Session { userId: string; role: Role; permissoes: Record<string, boolean>; temPerfil: boolean }

let session: Session | null = null

/** Define o usuário logado para a requisição seguinte. `loginAs(null)` = visitante. */
export function loginAs(role: Role | null, permissoes: Record<string, boolean> = {}, userId = 'cadmin00000000000000000001') {
  session = role ? { userId, role, permissoes, temPerfil: true } : null
}

const LEVEL: Record<string, number> = { SUPERADMIN: 3, ADMIN: 2, EDITOR: 1 }
const deny = (error: string, status: number) => ({ ok: false as const, response: NextResponse.json({ error }, { status }) })
const ok = () => ({ ok: true as const, ...session! })

/** Implementação de `@/lib/apiAuth` com as mesmas regras de acesso, mas lendo a sessão de `loginAs`. */
export async function apiAuthMock() {
  const actual = await vi.importActual<typeof import('@/lib/apiAuth')>('@/lib/apiAuth')
  return {
    ...actual,
    requireAuth: vi.fn(async () => (session ? ok() : deny('Não autorizado', 401))),
    requireAdmin: vi.fn(async () => {
      if (!session) return deny('Não autorizado', 401)
      return (LEVEL[session.role] ?? 0) < 2 ? deny('Requer privilégios de administrador', 403) : ok()
    }),
    requireSuperAdmin: vi.fn(async () => {
      if (!session) return deny('Não autorizado', 401)
      return session.role !== 'SUPERADMIN' ? deny('Requer Super Admin', 403) : ok()
    }),
    requirePermissao: vi.fn(async (_req: unknown, permissao: string) => {
      if (!session) return deny('Não autorizado', 401)
      if (session.role === 'SUPERADMIN' || session.role === 'ADMIN') return ok()
      return session.permissoes[permissao] ? ok() : deny(`Sem permissão: ${permissao}`, 403)
    }),
  }
}

export function resetSession() { session = null }

/** Monta uma NextRequest. `body` objeto vira JSON com Content-Type correto. */
export function req(url: string, opts: { method?: string; body?: unknown; headers?: Record<string, string>; raw?: string } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) }
  let body: string | undefined = opts.raw
  if (opts.body !== undefined) { body = JSON.stringify(opts.body); headers['content-type'] ??= 'application/json' }
  return new NextRequest(new URL(url, 'http://localhost:3000'), { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body })
}

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) })

/** CUID válido para os testes (formato: "c" + 24 caracteres). */
export const ID = 'c' + 'a1b2c3d4e5f6a1b2c3d4e5f6'
export const ID2 = 'c' + 'z9y8x7w6v5u4z9y8x7w6v5u4'

export async function json(res: Response) { return res.json() }
