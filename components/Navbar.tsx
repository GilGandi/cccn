'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'

const links = [
  { href: '/',          label: 'Início' },
  { href: '/historia',  label: 'Nossa História' },
  { href: '/lideranca', label: 'Liderança' },
  { href: '/galeria',   label: 'Galeria' },
  { href: '/agenda',    label: 'Agenda' },
  { href: '/palavras',  label: 'Palavras' },
  { href: '/louvor',    label: 'Louvor' },
  { href: '/inscricoes',label: 'Eventos' },
  { href: '/doacoes',   label: 'Doações' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <nav style={{ borderBottom: '1px solid rgba(240,237,232,0.12)' }}
      className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/92 backdrop-blur-md animate-fade-down">

      {/* Barra principal */}
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between px-5 sm:px-8 lg:px-16 py-3">
        <Link href="/" className="flex items-center gap-3" onClick={close}>
          <Image src="/logo.png" alt="CCCN" width={42} height={42} className="rounded-full" />
          <div className="whitespace-nowrap font-display text-[0.95rem] leading-tight text-[#f0ede8]">
            Comunidade Cristã
            <span className="block font-body text-[0.75rem] tracking-[0.18em] uppercase text-[#c8b99a]">
              de Campos Novos
            </span>
          </div>
        </Link>

        {/* Desktop links */}
        <ul className="hidden xl:flex items-center gap-6 xl:gap-8 list-none">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href}
                className="whitespace-nowrap font-body text-[0.75rem] tracking-[0.12em] uppercase text-[#888480] hover:text-[#f0ede8] transition-colors duration-300">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Hamburger */}
        <button className="xl:hidden flex flex-col justify-center gap-[5px] w-9 h-9 p-1 -mr-1"
          onClick={() => setOpen(!open)} aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open} aria-controls="menu-mobile">
          <span className={`block w-full h-px bg-[#f0ede8] transition-all duration-300 origin-center ${open ? 'rotate-45 translate-y-[6px]' : ''}`} />
          <span className={`block w-full h-px bg-[#f0ede8] transition-all duration-300 ${open ? 'opacity-0 scale-x-0' : ''}`} />
          <span className={`block w-full h-px bg-[#f0ede8] transition-all duration-300 origin-center ${open ? '-rotate-45 -translate-y-[6px]' : ''}`} />
        </button>
      </div>

      {/* Mobile menu — max-h generoso para caber todos os links */}
      <div id="menu-mobile" inert={!open} style={{ borderTop: open ? '1px solid rgba(240,237,232,0.12)' : 'none' }}
        className={`xl:hidden overflow-hidden transition-all duration-300 ${open ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'}`}>
        <div className="flex flex-col py-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={close}
              className="px-6 py-3.5 font-body text-[0.75rem] tracking-[0.15em] uppercase text-[#888480] hover:text-[#f0ede8] hover:bg-white/[0.04] transition-colors active:bg-white/[0.08]">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  )
}
