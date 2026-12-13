import { toSafeHtml } from '@/lib/richtext'

/**
 * Exibe conteúdo formatado do admin. O HTML é sanitizado no servidor (lista de
 * tags e estilos permitidos) e texto simples antigo mantém parágrafos e quebras.
 */
export default function RichText({ html, className = '' }: { html: string | null | undefined; className?: string }) {
  const safe = toSafeHtml(html)
  if (!safe) return null
  return <div className={`rich-content ${className}`} dangerouslySetInnerHTML={{ __html: safe }} />
}
