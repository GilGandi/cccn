import PageLoading from '@/components/PageLoading'
import { prisma } from '@/lib/prisma'
import { safeImageSrc } from '@/lib/safeUrl'

// Splash de /links: usa a imagem escolhida no admin; sem escolha, a logo do site.
export default async function Loading() {
  const perfil = await prisma.linksPerfil.findUnique({ where: { id: 'singleton' }, select: { splashUrl: true } }).catch(() => null)
  return <PageLoading src={safeImageSrc(perfil?.splashUrl) || '/logo.png'} />
}
