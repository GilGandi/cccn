'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FONT_OPTIONS } from '@/lib/font-options'
import { inp, lbl, btnPrimary } from '@/components/admin/ui'

export default function FontSelector() {
  const router = useRouter()
  const [value, setValue] = useState('default')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    fetch('/api/admin/font')
      .then(r => r.json())
      .then(d => { if (d.fontKey) setValue(d.fontKey) })
      .catch(() => {})
  }, [])

  async function save() {
    setStatus('saving')
    const r = await fetch('/api/admin/font', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fontKey: value }),
    })
    if (r.ok) {
      setStatus('saved')
      router.refresh()
    } else {
      setStatus('error')
    }
    setTimeout(() => setStatus('idle'), 3000)
  }

  return (
    <div>
      <label className={lbl}>
        Fonte do site
      </label>
      <select
        value={value}
        onChange={e => setValue(e.target.value)}
        className={inp}
      >
        {FONT_OPTIONS.map(o => (
          <option key={o.key} value={o.key}>{o.label}</option>
        ))}
      </select>
      <div className="flex items-center gap-3 mt-3">
        <button
          onClick={save}
          disabled={status === 'saving'}
          className={btnPrimary}
        >
          {status === 'saving' ? 'Salvando...' : 'Aplicar fonte'}
        </button>
        {status === 'saved' && <span className="font-body text-[0.8rem] text-green-400">✓ Fonte aplicada</span>}
        {status === 'error' && <span className="font-body text-[0.8rem] text-red-400">✗ Erro ao salvar</span>}
      </div>
      <p className="font-body text-[0.62rem] text-[#807c77] mt-1">
        Vale para o site inteiro e é salvo separadamente do botão "Salvar tudo".
      </p>
    </div>
  )
}
