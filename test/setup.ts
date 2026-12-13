import { beforeEach, vi } from 'vitest'
import { resetSession } from './mocks'

// Em todos os testes: Prisma falso (sem banco) e autenticação controlada por loginAs().
vi.mock('@/lib/prisma', async () => ({ prisma: (await import('./mocks')).prisma }))
vi.mock('@/lib/apiAuth', async () => (await import('./mocks')).apiAuthMock())

beforeEach(() => {
  vi.resetAllMocks()
  resetSession()
})
