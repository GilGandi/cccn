'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EditorContent, Node, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import TextAlign from '@tiptap/extension-text-align'
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style'
import { EMOJIS, RICH_COLORS, RICH_SIZES, corIlegivel, semCoresIlegiveis, toEditorHtml } from '@/lib/richtext-shared'

type Props = {
  value: string
  onChange: (html: string) => void
  /** Se informado, cria um <input type="hidden"> com o HTML (formulários não controlados). */
  name?: string
  label?: string
  placeholder?: string
  /** Altura do campo compacto, em linhas aproximadas. */
  rows?: number
  className?: string
  /** Se informado, libera imagens (botão, colar e arrastar) e linha divisória. Recebe o arquivo e devolve a URL. */
  onEnviarImagem?: (file: File) => Promise<string>
}

/** Imagem do artigo. Só aceita as enviadas pelo painel; o texto alternativo também é a legenda. */
const Imagem = Node.create({
  name: 'image',
  group: 'block',
  draggable: true,
  addAttributes: () => ({ src: { default: null }, alt: { default: '' } }),
  parseHTML: () => [{ tag: 'img[src^="/api/palavras/imagens/"]' }],
  renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
})
const imagensDe = (d: DataTransfer | null) => Array.from(d?.files ?? []).filter(f => f.type.startsWith('image/'))

const ICON = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const sel = 'bg-[#0f0f0f] border border-white/[0.08] text-[#c9c5be] font-body text-[0.72rem] rounded-md px-1.5 py-1 outline-none focus:border-[#c8b99a] max-w-[9.5rem]'

function Btn({ on, active, title, children, disabled }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled}
      onMouseDown={e => e.preventDefault()} onClick={on}
      className={`shrink-0 min-w-[30px] h-[30px] px-1.5 inline-flex items-center justify-center rounded-md text-[0.8rem] transition-colors disabled:opacity-30 ${active ? 'bg-[#c8b99a]/20 text-[#c8b99a]' : 'text-[#888480] hover:text-[#f0ede8] hover:bg-white/[0.06]'}`}>
      {children}
    </button>
  )
}
const Sep = () => <span className="shrink-0 w-px h-5 bg-white/[0.08] mx-1" />

function Toolbar({ editor, extra, onImagem }: { editor: Editor; extra?: React.ReactNode; onImagem?: (files: File[]) => void }) {
  const arquivo = useRef<HTMLInputElement>(null)
  const [pop, setPop] = useState<null | 'color' | 'emoji' | 'link'>(null)
  const [url, setUrl] = useState('')
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), quote: e.isActive('blockquote'), link: e.isActive('link'),
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }),
      left: e.isActive({ textAlign: 'left' }), center: e.isActive({ textAlign: 'center' }), right: e.isActive({ textAlign: 'right' }),
      size: (e.getAttributes('textStyle').fontSize as string) || '',
      color: (e.getAttributes('textStyle').color as string) || '',
      img: e.isActive('image'), alt: (e.getAttributes('image').alt as string) || '',
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()

  const aplicarLink = () => {
    let href = url.trim()
    if (!href) { run().extendMarkRange('link').unsetLink().run(); setPop(null); return }
    if (!/^(https?:|mailto:|tel:)/i.test(href)) href = 'https://' + href
    run().extendMarkRange('link').setLink({ href }).run()
    setPop(null); setUrl('')
  }

  const block = st.h2 ? 'h2' : st.h3 ? 'h3' : 'p'

  return (
    <div className="border-b border-white/[0.06] bg-[#0d0d0d] rounded-t-md">
      <div className="flex items-center">
      <div className={`flex-1 min-w-0 flex items-center gap-0.5 px-1.5 py-1 ${onImagem ? 'flex-wrap' : 'overflow-x-auto [scrollbar-width:thin]'}`}>
        <select className={sel} title="Estilo do bloco" aria-label="Estilo do bloco" value={block}
          onChange={e => { const v = e.target.value; if (v === 'p') run().setParagraph().run(); else run().setHeading({ level: v === 'h2' ? 2 : 3 }).run() }}>
          <option value="p">Parágrafo</option><option value="h2">Título</option><option value="h3">Subtítulo</option>
        </select>
        <select className={sel} title="Tamanho" aria-label="Tamanho" value={RICH_SIZES.some(s => s.value === st.size) ? st.size : ''}
          onChange={e => { const v = e.target.value; if (v) run().setFontSize(v).run(); else run().unsetFontSize().run() }}>
          {RICH_SIZES.map(s => <option key={s.label} value={s.value}>{s.label}</option>)}
        </select>
        <Sep />
        <Btn title="Negrito" active={st.bold} on={() => run().toggleBold().run()}><b>B</b></Btn>
        <Btn title="Itálico" active={st.italic} on={() => run().toggleItalic().run()}><i>I</i></Btn>
        <Btn title="Sublinhado" active={st.underline} on={() => run().toggleUnderline().run()}><u>S</u></Btn>
        <Btn title="Tachado" active={st.strike} on={() => run().toggleStrike().run()}><s>T</s></Btn>
        <Btn title="Cor do texto" active={pop === 'color'} on={() => setPop(pop === 'color' ? null : 'color')}>
          <span className="flex flex-col items-center leading-none"><span className="font-medium">A</span>
            <span className="w-3.5 h-[3px] rounded-sm mt-0.5" style={{ background: st.color || '#888480' }} /></span>
        </Btn>
        <Sep />
        <Btn title="Lista com marcadores" active={st.ul} on={() => run().toggleBulletList().run()}>
          <svg {...ICON}><line x1="9" y1="6" x2="20" y2="6" /><line x1="9" y1="12" x2="20" y2="12" /><line x1="9" y1="18" x2="20" y2="18" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>
        </Btn>
        <Btn title="Lista numerada" active={st.ol} on={() => run().toggleOrderedList().run()}>
          <svg {...ICON}><line x1="10" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="10" y1="18" x2="21" y2="18" /><path d="M4 6h1v4M4 10h2M4 14h2l-2 3h2" /></svg>
        </Btn>
        <Btn title="Citação" active={st.quote} on={() => run().toggleBlockquote().run()}>“</Btn>
        <Sep />
        <Btn title="Alinhar à esquerda" active={st.left} on={() => run().setTextAlign('left').run()}>
          <svg {...ICON}><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="14" y2="12" /><line x1="3" y1="18" x2="18" y2="18" /></svg>
        </Btn>
        <Btn title="Centralizar" active={st.center} on={() => run().setTextAlign('center').run()}>
          <svg {...ICON}><line x1="3" y1="6" x2="21" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="5" y1="18" x2="19" y2="18" /></svg>
        </Btn>
        <Btn title="Alinhar à direita" active={st.right} on={() => run().setTextAlign('right').run()}>
          <svg {...ICON}><line x1="3" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="6" y1="18" x2="21" y2="18" /></svg>
        </Btn>
        <Sep />
        <Btn title="Link" active={st.link || pop === 'link'} on={() => {
          if (pop === 'link') { setPop(null); return }
          setUrl((editor.getAttributes('link').href as string) || ''); setPop('link')
        }}>
          <svg {...ICON}><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
        </Btn>
        {onImagem && (
          <>
            <Btn title="Inserir imagem" on={() => arquivo.current?.click()}>
              <svg {...ICON}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5L5 20" /></svg>
            </Btn>
            <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Escolher imagem"
              onChange={e => { onImagem(Array.from(e.target.files ?? [])); e.target.value = '' }} />
            <Btn title="Linha divisória" on={() => run().setHorizontalRule().run()}>—</Btn>
          </>
        )}
        <Btn title="Emoji" active={pop === 'emoji'} on={() => setPop(pop === 'emoji' ? null : 'emoji')}>🙂</Btn>
        <Btn title="Limpar formatação" on={() => run().unsetAllMarks().clearNodes().run()}>
          <svg {...ICON}><path d="M4 7V4h16v3M9 20h6M12 4v16" /><line x1="3" y1="21" x2="21" y2="3" /></svg>
        </Btn>
        <Sep />
        <Btn title="Desfazer" disabled={!st.canUndo} on={() => run().undo().run()}>
          <svg {...ICON}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-15-6.7L3 13" /></svg>
        </Btn>
        <Btn title="Refazer" disabled={!st.canRedo} on={() => run().redo().run()}>
          <svg {...ICON}><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 15-6.7L21 13" /></svg>
        </Btn>
      </div>
      {extra && <div className="shrink-0 px-1 border-l border-white/[0.06]">{extra}</div>}
      </div>

      {st.img && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-white/[0.06]">
          <input value={st.alt} onChange={e => editor.commands.updateAttributes('image', { alt: e.target.value })} maxLength={200}
            aria-label="Legenda da imagem" placeholder="Legenda da imagem (opcional)"
            className="flex-1 min-w-0 bg-[#0f0f0f] border border-white/[0.08] text-[#f0ede8] font-body text-[0.8rem] px-2.5 py-1.5 rounded-md outline-none focus:border-[#c8b99a]" />
          <button type="button" onClick={() => run().deleteSelection().run()} className="font-body text-[0.7rem] text-red-400 hover:text-red-300">Remover imagem</button>
        </div>
      )}
      {pop === 'color' && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-t border-white/[0.06]">
          {RICH_COLORS.map(c => (
            <button key={c} type="button" title={c} aria-label={`Cor ${c}`} onMouseDown={e => e.preventDefault()}
              onClick={() => { run().setColor(c).run(); setPop(null) }}
              className="w-6 h-6 rounded-full border border-white/20" style={{ background: c }} />
          ))}
          <label className="inline-flex items-center gap-1.5 font-body text-[0.68rem] text-[#888480] cursor-pointer">
            <input type="color" aria-label="Cor personalizada" value={/^#[0-9a-f]{6}$/i.test(st.color) ? st.color : '#c8b99a'}
              onChange={e => corIlegivel(e.target.value) ? run().unsetColor().run() : run().setColor(e.target.value).run()} className="w-7 h-6 bg-transparent border-0 p-0 cursor-pointer" />
            Outra cor
          </label>
          <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => { run().unsetColor().run(); setPop(null) }}
            className="font-body text-[0.68rem] text-[#888480] hover:text-[#f0ede8] underline">Cor padrão</button>
        </div>
      )}
      {pop === 'emoji' && (
        <div className="px-3 py-2 border-t border-white/[0.06]">
          <div className="flex flex-wrap gap-0.5 max-h-28 overflow-y-auto">
            {EMOJIS.map(em => (
              <button key={em} type="button" onMouseDown={e => e.preventDefault()}
                onClick={() => run().insertContent(em).run()}
                className="w-8 h-8 text-[1.1rem] rounded hover:bg-white/[0.08]">{em}</button>
            ))}
          </div>
          <p className="font-body text-[0.62rem] text-[#807c77] mt-1.5">Dica: o teclado do celular e o atalho de emoji do computador também funcionam.</p>
        </div>
      )}
      {pop === 'link' && (
        <form className="flex items-center gap-2 px-3 py-2 border-t border-white/[0.06]"
          onSubmit={e => { e.preventDefault(); aplicarLink() }}>
          <input autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://exemplo.com (vazio remove o link)"
            className="flex-1 min-w-0 bg-[#0f0f0f] border border-white/[0.08] text-[#f0ede8] font-body text-[0.8rem] px-2.5 py-1.5 rounded-md outline-none focus:border-[#c8b99a]" />
          <button type="submit" className="px-3 py-1.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.68rem] tracking-widest uppercase rounded-md">Aplicar</button>
        </form>
      )}
    </div>
  )
}

export default function RichTextEditor({ value, onChange, name, label = 'Texto', placeholder, rows = 3, className = '', onEnviarImagem }: Props) {
  const [full, setFull] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [html, setHtml] = useState(() => toEditorHtml(value))
  const last = useRef(toEditorHtml(value))
  const cb = useRef(onChange)
  cb.current = onChange
  useEffect(() => setMounted(true), [])
  const [aviso, setAviso] = useState('')
  const comImagens = !!onEnviarImagem
  const editorRef = useRef<Editor | null>(null)

  const inserirImagens = async (files: File[], pos?: number) => {
    if (!onEnviarImagem || !files.length) return
    setAviso('Enviando imagem…')
    let erro = ''
    for (const f of files) {
      try {
        const src = await onEnviarImagem(f)
        const ed = editorRef.current
        if (!ed || ed.isDestroyed) return
        const no = [{ type: 'image', attrs: { src, alt: '' } }, { type: 'paragraph' }]
        if (pos !== undefined) ed.chain().focus().insertContentAt(Math.min(pos, ed.state.doc.content.size), no).run()
        else ed.chain().focus().insertContent(no).run()
      } catch (e) { erro = e instanceof Error ? e.message : 'Erro ao enviar a imagem.' }
    }
    setAviso(erro)
  }
  const inserirRef = useRef(inserirImagens)
  inserirRef.current = inserirImagens

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
        code: false, codeBlock: false, ...(comImagens ? {} : { horizontalRule: false as const }),
      }),
      ...(comImagens ? [Imagem] : []),
      TextStyle, Color, FontSize,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder || 'Escreva aqui…' }),
    ],
    content: last.current,
    editorProps: {
      attributes: { class: 'px-3 py-2.5 min-h-full', 'aria-label': label },
      // Texto colado do Word/Google Docs vem com cor preta: some no fundo escuro, então volta ao branco padrão.
      transformPastedHTML: semCoresIlegiveis,
      handlePaste: (_view, e) => {
        const files = comImagens ? imagensDe(e.clipboardData) : []
        // Word e Google Docs colam texto junto com uma "foto" do trecho: nesse caso vale o texto.
        if (!files.length || e.clipboardData?.getData('text/plain')) return false
        inserirRef.current(files)
        return true
      },
      handleDrop: (view, e, _slice, moved) => {
        const files = comImagens && !moved ? imagensDe(e.dataTransfer) : []
        if (!files.length) return false
        e.preventDefault()
        inserirRef.current(files, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos)
        return true
      },
    },
    onUpdate: ({ editor: e }) => {
      const out = e.isEmpty && !e.getHTML().includes('<img') ? '' : e.getHTML()
      last.current = out; setHtml(out)
      cb.current(out)
    },
  })

  editorRef.current = editor

  // Valor trocado de fora (ex.: abrir outro item no mesmo formulário).
  useEffect(() => {
    if (!editor) return
    const next = toEditorHtml(value)
    if (next !== last.current && value !== last.current) {
      last.current = next; setHtml(next)
      editor.commands.setContent(next, { emitUpdate: false })
    }
  }, [value, editor])

  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setFull(false) } }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev }
  }, [full])

  useEffect(() => { if (full) editor?.commands.focus('end') }, [full, editor])

  const expandBtn = (
    <button type="button" onClick={() => setFull(f => !f)} title={full ? 'Voltar ao tamanho normal' : 'Expandir em tela cheia'}
      aria-label={full ? 'Voltar ao tamanho normal' : 'Expandir em tela cheia'}
      className="p-1.5 rounded-md text-[#807c77] hover:text-[#c8b99a] hover:bg-white/[0.06] transition-colors">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {full
          ? <><polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" /></>
          : <><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" /></>}
      </svg>
    </button>
  )

  const body = editor && (
    <>
      <Toolbar editor={editor} extra={full ? undefined : expandBtn} onImagem={comImagens ? inserirImagens : undefined} />
      {aviso && <p role="status" className="px-3 py-1.5 font-body text-[0.72rem] text-[#c8b99a] border-b border-white/[0.06]">{aviso}</p>}
      <div className={full ? 'flex-1 overflow-y-auto' : 'overflow-y-auto'} style={full ? undefined : { height: `${Math.max(rows, 2) * 1.6 + 1.2}rem` }}>
        <EditorContent editor={editor}
          className={`rich-content font-body leading-relaxed text-[#c9c5be] ${full ? 'text-[1rem] max-w-[760px] mx-auto h-full' : 'text-[0.85rem]'}`} />
      </div>
    </>
  )

  const chars = editor?.getText().length ?? 0

  return (
    <div className={className}>
      {name && <input type="hidden" name={name} value={html} />}
      {full && mounted ? (
        <>
          <div style={{ height: `${Math.max(rows, 2) * 1.6 + 3.6}rem` }} className="rounded-md border border-dashed border-white/[0.08] flex items-center justify-center font-body text-[0.7rem] text-[#807c77]">Editando em tela cheia…</div>
          {createPortal(
            <div className="fixed inset-0 z-[100] flex flex-col bg-[#0a0a0a]" role="dialog" aria-modal="true" aria-label={label}>
              <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/[0.06] shrink-0">
                <h2 className="font-display text-[1rem] text-[#f0ede8] truncate">{label}</h2>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden sm:inline font-body text-[0.65rem] text-[#807c77] tabular-nums">{chars} caracteres</span>
                  <button type="button" onClick={() => setFull(false)}
                    className="px-3 py-1.5 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.7rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0]">Concluir</button>
                </div>
              </div>
              <div className="flex-1 min-h-0 flex flex-col">{body}</div>
            </div>,
            document.body,
          )}
        </>
      ) : (
        <div className="relative rounded-md border border-white/[0.08] bg-[#0f0f0f] focus-within:border-[#c8b99a]/50 transition-colors">
          {body}
        </div>
      )}
    </div>
  )
}
