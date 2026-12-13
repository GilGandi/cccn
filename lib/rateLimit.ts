// Rate limiter em memória — simples e sem dependência externa
// Para escala maior, substituir por Upstash Redis.

const store = new Map<string, { count: number; reset: number }>()

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || now > entry.reset) {
    store.set(key, { count: 1, reset: now + windowMs })
    return true
  }

  if (entry.count >= max) return false

  entry.count++
  return true
}

/** true se a chave já atingiu o limite (não consome). */
export function isRateLimited(key: string, max: number, _windowMs?: number): boolean {
  const e = store.get(key)
  return !!e && Date.now() <= e.reset && e.count >= max
}

/** Registra uma ocorrência (ex.: tentativa de login falha). */
export function rateLimitHit(key: string, windowMs: number): void {
  const now = Date.now()
  const e = store.get(key)
  if (!e || now > e.reset) store.set(key, { count: 1, reset: now + windowMs })
  else e.count++
}

export function rateLimitReset(key: string): void { store.delete(key) }

// Limpeza periódica para evitar memory leak
if (typeof globalThis !== 'undefined' && !(globalThis as any).__rateLimitCleanup) {
  ;(globalThis as any).__rateLimitCleanup = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of store.entries()) {
      if (now > entry.reset) store.delete(key)
    }
  }, 5 * 60 * 1000)
}
