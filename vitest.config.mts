import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    setupFiles: ['./test/setup.ts'],
    environment: 'node',
    include: ['**/*.test.{ts,mts,mjs}'],
    exclude: ['node_modules/**', '.next/**'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      // Lógica de servidor: regras de negócio, validações, autenticação, repositórios e rotas da API.
      // (Páginas e componentes React não entram: exigiriam testes de interface, não de lógica.)
      include: ['lib/**/*.ts', 'app/api/**/*.ts', 'proxy.ts'],
      exclude: ['**/*.test.*', 'lib/domain/entities.ts'],
      reporter: ['text', 'text-summary', 'json-summary'],
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
  },
})
