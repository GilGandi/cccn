import { test, expect } from 'vitest'
import { GET, POST } from './[...nextauth]/route'

test('expõe o mesmo handler do NextAuth para GET e POST', () => {
  expect(typeof GET).toBe('function')
  expect(GET).toBe(POST)
})
