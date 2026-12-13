import { type NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'
import { isRateLimited, rateLimitHit, rateLimitReset } from '@/lib/rateLimit'
import bcrypt from 'bcryptjs'

// Hash bcrypt (custo 12) válido e descartável: mantém o tempo de resposta igual quando o usuário não existe
const DUMMY_HASH = '$2b$12$otIEGIdOELE2ZCNgbAxsj.0Y4nOVxhi.gZPkzlyT5rDmVDe.B6SPG'

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60, updateAge: 60 * 60 },
  pages: { signIn: '/admin/login' },
  useSecureCookies: process.env.NODE_ENV === 'production',
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.session-token'
        : 'next-auth.session-token',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production' },
    },
    csrfToken: {
      name: process.env.NODE_ENV === 'production'
        ? '__Host-next-auth.csrf-token'
        : 'next-auth.csrf-token',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production' },
    },
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Usuário', type: 'text' },
        password: { label: 'Senha',   type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.username || !credentials?.password) return null
        if (typeof credentials.username !== 'string' || typeof credentials.password !== 'string') return null
        if (credentials.username.length > 100 || credentials.password.length > 200) return null

        // Último valor de X-Forwarded-For = IP acrescentado pelo proxy da hospedagem (o primeiro pode ser forjado)
        const xff = (req as any)?.headers?.['x-forwarded-for']
        const raw = Array.isArray(xff) ? xff.join(',') : typeof xff === 'string' ? xff : ''
        const partes = raw.split(',').map((p: string) => p.trim()).filter(Boolean)
        const hops = Math.max(1, parseInt(process.env.TRUSTED_PROXY_HOPS || '1', 10) || 1)
        const ip = partes.length ? partes[Math.max(0, partes.length - hops)] : 'unknown'
        const usernameLower = credentials.username.toLowerCase().trim()

        // Só tentativas FALHAS contam: assim ninguém trava a conta de outra pessoa com logins válidos,
        // e o limite por usuário é por IP (um atacante não bloqueia o admin vindo de outro IP).
        const kIp = `login:ip:${ip}`, kUserIp = `login:user:${usernameLower}:${ip}`, kUser = `login:user:${usernameLower}`
        if (isRateLimited(kIp, 10, 15 * 60 * 1000) || isRateLimited(kUserIp, 5, 15 * 60 * 1000) || isRateLimited(kUser, 40, 15 * 60 * 1000))
          throw new Error('Muitas tentativas. Tente novamente em 15 minutos.')

        const user = await prisma.user.findUnique({
          where: { username: usernameLower },
          include: { perfil: { select: { id: true, nome: true, permissoes: true } } },
        })

        const hash  = user?.password ?? DUMMY_HASH
        const valid = await bcrypt.compare(credentials.password, hash)
        if (!user || !valid) {
          rateLimitHit(kIp, 15 * 60 * 1000); rateLimitHit(kUserIp, 15 * 60 * 1000); rateLimitHit(kUser, 15 * 60 * 1000)
          return null
        }
        rateLimitReset(kUserIp)

        return {
          id:         user.id,
          name:       user.name,
          username:   user.username,
          role:       user.role,
          perfilId:   user.perfilId,
          perfilNome: user.perfil?.nome,
          permissoes: user.perfil?.permissoes ? JSON.parse(user.perfil.permissoes) : {},
          contaIncompleta: !user.email,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // Só atualiza no login — não faz query no banco a cada refresh
      // Evita falhas silenciosas que zeravam o role
      if (user) {
        token.id         = (user as any).id
        token.username   = (user as any).username
        token.role       = (user as any).role
        token.perfilId   = (user as any).perfilId
        token.perfilNome = (user as any).perfilNome
        token.permissoes = (user as any).permissoes
        token.contaIncompleta = (user as any).contaIncompleta
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id          = token.id
        session.user.name                 = token.name as string
        ;(session.user as any).username   = token.username
        ;(session.user as any).role       = token.role
        ;(session.user as any).perfilId   = token.perfilId
        ;(session.user as any).perfilNome = token.perfilNome
        ;(session.user as any).permissoes = token.permissoes
      }
      return session
    },
  },
}
