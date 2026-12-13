import { resolverIcone } from '@/lib/linkIcons'

/** Ícone de um link: simple-icons/Iconify (colorido pelo tema), imagem HTTPS ou ícone genérico. */
export default function LinkIcon({ url, icone, size = 22 }: { url: string; icone?: string | null; size?: number }) {
  const r = resolverIcone(url, icone)
  if (r.kind === 'mask') {
    return (
      <span aria-hidden className="inline-block shrink-0 bg-current"
        style={{ width: size, height: size, WebkitMask: `url(${r.src}) center/contain no-repeat`, mask: `url(${r.src}) center/contain no-repeat` }} />
    )
  }
  if (r.kind === 'img') {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={r.src} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} referrerPolicy="no-referrer" />
  }
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  )
}
