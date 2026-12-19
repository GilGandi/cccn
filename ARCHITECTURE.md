# Arquitetura — CCCN Site

## Clean Architecture Aplicada ao Next.js

```
app/                     ← Delivery Layer (HTTP, UI)
  api/                   ← Controllers HTTP
  (public)/              ← Pages públicas (SSR/RSC)
  admin/                 ← Pages admin (CSR)

lib/                     ← Infrastructure + Use Cases
  domain/                ← Entidades e regras de negócio puras
  repositories/          ← Acesso a dados (Prisma)
  use-cases/             ← Casos de uso da aplicação
  apiAuth.ts             ← Auth middleware
  prisma.ts              ← Instância do ORM
  validators.ts          ← Validações de domínio
  rateLimit.ts           ← Proteção de infraestrutura

components/              ← UI Components
  admin/                 ← Componentes do painel
```

## Regras de dependência

- `domain/` não importa nada externo
- `repositories/` importa apenas `domain/` e `prisma`
- `use-cases/` importa `domain/` e `repositories/`
- `api/` importa `use-cases/`, `apiAuth`, `validators`
- `components/` importa apenas tipos de `domain/`

## Notas operacionais

- **Limite de tentativas (`lib/rateLimit.ts`)**: guarda os contadores na memória do processo. Funciona para a instância única atual do Railway, mas zera a cada reinício e não é compartilhado entre instâncias. Se o site passar a rodar com mais de uma instância, trocar por Redis (ex.: Upstash).
- **Banco de dados**: a migration `20240201000000_baseline_completo` assume que as tabelas antigas já existem; `prisma migrate deploy` não recria o banco a partir de um Postgres vazio. Para recuperação de desastre, mantenha backups automáticos do Postgres no Railway e restaure o backup em vez de reaplicar as migrations. Em ambiente novo de desenvolvimento use `npm run db:push`.
- **Dependências**: o `package-lock.json` é versionado e o build do CI usa `npm ci`, que instala exatamente o lockfile. No Railway, a fase de instalação do Nixpacks já roda `npm ci`; o comando de build usa `npm install` porque `npm ci` apaga `node_modules` e falha com EBUSY no volume de cache `node_modules/.cache`. Ao atualizar pacotes, rode `npm audit --omit=dev`.
- **Permissões**: usuário sem perfil não tem nenhuma permissão (negar por padrão). Novos usuários Editor recebem o perfil Editor automaticamente.
