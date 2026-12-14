'use client'
import { useState } from 'react'
import Image from 'next/image'

export default function EsqueciSenha() {
  const [ident, setIdent] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setErro(''); setMsg('')
    try {
      const r = await fetch('/api/senha/esqueci', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identificador: ident }) })
      const d = await r.json().catch(() => ({}))
      if (r.ok) setMsg(d.mensagem || 'Verifique seu e-mail.')
      else setErro(d.error || 'Não foi possível enviar agora.')
    } catch { setErro('Erro de conexão. Tente novamente.') }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-10">
          <Image src="/logo.png" alt="CCCN" width={64} height={64} className="rounded-full mb-4" />
          <h1 className="font-display text-[1.6rem] text-[#f0ede8]">Esqueci minha senha</h1>
          <p className="font-body text-[0.8rem] text-[#888480] mt-2 text-center">Informe seu e-mail ou usuário. Se a conta tiver e-mail cadastrado, enviaremos um link para criar uma nova senha.</p>
        </div>
        {msg ? (
          <p className="font-body text-[0.85rem] text-[#c8b99a] text-center bg-[#c8b99a]/[0.06] px-3 py-3 rounded-md">{msg}</p>
        ) : (
          <form onSubmit={enviar} className="flex flex-col gap-5">
            <input type="text" value={ident} onChange={e => setIdent(e.target.value)} required placeholder="e-mail ou usuário" autoComplete="username" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77] disabled:opacity-40" />
            {erro && <p className="font-body text-[0.8rem] text-red-400 text-center bg-red-500/[0.06] px-3 py-2 rounded-md">{erro}</p>}
            <button type="submit" disabled={loading} className="mt-2 py-3 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-colors disabled:opacity-60">{loading ? 'Enviando...' : 'Enviar link'}</button>
          </form>
        )}
        <a href="/admin/login" className="block text-center mt-6 font-body text-[0.75rem] text-[#888480] hover:text-[#c8b99a] transition-colors">Voltar ao login</a>
      </div>
    </div>
  )
}
