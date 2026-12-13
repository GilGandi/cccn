'use client'
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Props = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Título exibido no editor em tela cheia */
  label?: string
}

/**
 * Textarea compacto com botão discreto para abrir um editor em tela cheia.
 * Funciona controlado ou não: o editor em tela cheia escreve no textarea
 * original via evento "input", então value/onChange/name/form seguem iguais.
 */
const ExpandableTextarea = forwardRef<HTMLTextAreaElement, Props>(function ExpandableTextarea(
  { label, className = '', ...props }, forwardedRef,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null)
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const setRef = useCallback((el: HTMLTextAreaElement | null) => {
    inner.current = el
    if (typeof forwardedRef === 'function') forwardedRef(el)
    else if (forwardedRef) forwardedRef.current = el
  }, [forwardedRef])

  return (
    <div className="relative">
      <textarea ref={setRef} {...props} className={`${className} pr-9`} />
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Expandir em tela cheia"
        aria-label="Expandir em tela cheia"
        className="absolute top-1.5 right-1.5 p-1.5 rounded-md text-[#807c77] hover:text-[#c8b99a] hover:bg-white/[0.06] transition-colors"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
        </svg>
      </button>
      {open && mounted && createPortal(
        <Fullscreen target={inner} title={label || 'Editor'} placeholder={props.placeholder}
          maxLength={props.maxLength} onClose={() => setOpen(false)} />,
        document.body,
      )}
    </div>
  )
})

function Fullscreen({ target, title, placeholder, maxLength, onClose }: {
  target: React.RefObject<HTMLTextAreaElement | null>
  title: string; placeholder?: string; maxLength?: number; onClose: () => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [count, setCount] = useState(target.current?.value.length ?? 0)

  useEffect(() => {
    const el = ref.current
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
    }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev }
  }, [onClose])

  const sync = (value: string) => {
    setCount(value.length)
    const t = target.current
    if (!t) return
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    setter?.call(t, value)
    t.dispatchEvent(new Event('input', { bubbles: true }))
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#0a0a0a]" role="dialog" aria-modal="true" aria-label={title}
      style={{ animation: 'expIn 0.15s ease both' }}>
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/[0.06] shrink-0">
        <h2 className="font-display text-[1rem] text-[#f0ede8] truncate">{title}</h2>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-body text-[0.65rem] text-[#807c77] tabular-nums">
            {count}{maxLength ? ` / ${maxLength}` : ''} caracteres
          </span>
          <button type="button" onClick={onClose}
            className="px-3 py-1.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.7rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0]">
            Concluir
          </button>
        </div>
      </div>
      <textarea
        ref={ref}
        defaultValue={target.current?.value ?? ''}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={e => sync(e.target.value)}
        className="flex-1 w-full resize-none bg-transparent text-[#f0ede8] font-body text-[1rem] leading-relaxed px-4 sm:px-[max(1.5rem,calc(50%-380px))] py-5 outline-none placeholder:text-[#807c77]"
      />
      <style>{`@keyframes expIn { from { opacity:0 } to { opacity:1 } }`}</style>
    </div>
  )
}

export default ExpandableTextarea
