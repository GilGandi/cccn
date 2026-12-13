import type { Metadata } from 'next'
import Image from 'next/image'
import WoodCross from '@/components/WoodCross'
import LinkIcon from '@/components/LinkIcon'
import { prisma } from '@/lib/prisma'
import { safeHref, safeImageSrc } from '@/lib/safeUrl'

export const revalidate = 0

// Página "secreta": só quem tem o endereço acessa. Fora do menu, rodapé e buscadores.
export const metadata: Metadata = {
  title: { absolute: 'Links — CCCN' },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

export default async function Links() {
  const [perfil, links] = await Promise.all([
    prisma.linksPerfil.findUnique({ where: { id: 'singleton' } }).catch(() => null),
    prisma.linkPagina.findMany({ where: { ativo: true }, orderBy: [{ ordem: 'asc' }, { createdAt: 'asc' }] }).catch(() => []),
  ])
  const nome = perfil?.nome || 'Comunidade Cristã de Campos Novos'
  const foto = safeImageSrc(perfil?.fotoUrl) || '/logo.png'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0a0a0a] text-[#f0ede8]">
      <WoodCross opacity={0.035} />
      <div className="relative z-10 mx-auto flex w-full max-w-[480px] flex-col items-center px-5 pb-14 pt-14 sm:pt-20">
        <div className="animate-fade-down relative h-24 w-24 overflow-hidden rounded-full border border-[rgba(240,237,232,0.12)] bg-[#0f0f0f]">
          <Image src={foto} alt={nome} fill sizes="96px" className="object-cover" unoptimized={foto.startsWith('https://')} priority />
        </div>
        <h1 className="animate-fade-up mt-5 text-center font-display text-[1.7rem] font-normal leading-tight">{nome}</h1>
        {perfil?.frase && (
          <p className="animate-fade-up mt-2 text-center font-body text-[0.9rem] font-light leading-relaxed text-[#888480]">{perfil.frase}</p>
        )}
        <span className="mt-5 block h-px w-10 bg-[#c8b99a]/60" />

        <ul className="mt-8 flex w-full flex-col gap-3">
          {links.map(l => (
            <li key={l.id}>
              <a href={safeHref(l.url)} target="_blank" rel="noopener noreferrer"
                className="group flex min-h-[3.4rem] items-center gap-4 rounded-md border border-[rgba(240,237,232,0.12)] bg-white/[0.02] px-5 py-3 transition-all duration-200 hover:border-[#c8b99a]/60 hover:bg-[#c8b99a]/[0.06] active:scale-[0.99]">
                <span className="text-[#c8b99a]"><LinkIcon url={l.url} icone={l.icone} /></span>
                <span className="flex-1 text-center font-body text-[0.9rem] tracking-wide text-[#f0ede8]">{l.titulo}</span>
                <span aria-hidden className="w-[22px] text-right text-[#888480] transition-transform group-hover:translate-x-0.5">›</span>
              </a>
            </li>
          ))}
        </ul>
        {links.length === 0 && <p className="mt-10 font-body text-[0.85rem] text-[#888480]">Em breve.</p>}
      </div>
    </main>
  )
}
