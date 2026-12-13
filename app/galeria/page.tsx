export const dynamic = 'force-dynamic'
import type { Metadata } from 'next'
import { OG_BASE } from '@/lib/site'

import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WoodCross from '@/components/WoodCross'
import GaleriaAlbums from './GaleriaAlbums'
import { getConfiguredGallery } from '@/lib/galleryAlbums'
import type { DriveAlbum } from '@/lib/googleDriveGallery'

export const metadata: Metadata = {
  title: 'Galeria',
  description: 'Fotos dos cultos e eventos da Comunidade Cristã de Campos Novos (CCCN).',
  alternates: { canonical: '/galeria' },
  openGraph: { ...OG_BASE, title: 'Galeria — CCCN', description: 'Fotos dos cultos e eventos da Comunidade Cristã de Campos Novos (CCCN).', url: '/galeria' },
}

export default async function Galeria() {
  let publicAlbums: DriveAlbum[] = []
  let unavailable = false
  try {
    publicAlbums = await getConfiguredGallery()
  } catch {
    unavailable = true
  }
  const totalFotos = publicAlbums.reduce((total, album) => total + album.fotos.length, 0)

  return (
    <main className="bg-[#0a0a0a] text-[#f0ede8]">
      <Navbar />
      <section className="relative mx-auto max-w-[1200px] overflow-hidden border-b border-white/[0.12] px-6 pb-16 pt-40 sm:px-10 lg:px-16">
        <WoodCross opacity={0.03} />
        <div className="relative z-10">
          <span className="mb-4 block font-body text-[0.75rem] tracking-[0.3em] uppercase text-[#c8b99a]">Memórias</span>
          <h1 className="font-display font-normal leading-[1.1] text-[#f0ede8]" style={{ fontSize: 'clamp(2.5rem,5vw,4rem)' }}>Nossa <em className="text-[#c8b99a]">galeria</em></h1>
          <p className="mt-3 font-body text-[0.9rem] text-[#888480]">{totalFotos} foto{totalFotos !== 1 ? 's' : ''} em {publicAlbums.length} álbum{publicAlbums.length !== 1 ? 's' : ''}</p>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-6 py-10 sm:px-10 lg:px-16 lg:py-14">
        {unavailable ? (
          <p className="py-20 text-center font-body text-[0.95rem] text-[#888480]">A galeria está temporariamente indisponível.</p>
        ) : publicAlbums.length === 0 ? (
          <p className="py-20 text-center font-body text-[0.95rem] text-[#888480]">Nenhum álbum disponível no momento.</p>
        ) : (
          <GaleriaAlbums albuns={publicAlbums} />
        )}
      </div>
      <Footer />
    </main>
  )
}
