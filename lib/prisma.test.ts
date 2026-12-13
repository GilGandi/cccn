import { test, expect, vi } from 'vitest'

const pg = vi.hoisted(() => ({ PrismaPg: vi.fn() }))
const client = vi.hoisted(() => ({ PrismaClient: vi.fn(function (this: any, opts: unknown) { this.opts = opts }) }))
vi.unmock('@/lib/prisma')
vi.mock('@prisma/adapter-pg', () => pg)
vi.mock('@prisma/client', () => client)

test('cria um único cliente, exige SSL verificado e guarda em globalThis fora de produção', async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@h/db?sslmode=require')
  const { prisma } = await import('./prisma')
  expect(pg.PrismaPg).toHaveBeenCalledWith(expect.objectContaining({ connectionString: 'postgresql://u:p@h/db?sslmode=verify-full', max: 10 }))
  expect(client.PrismaClient).toHaveBeenCalledTimes(1)
  expect((globalThis as any).prisma).toBe(prisma)
  vi.unstubAllEnvs()
})
