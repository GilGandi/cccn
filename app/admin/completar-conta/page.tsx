'use client'
import { useState } from 'react'
import { signOut } from 'next-auth/react'
import Image from 'next/image'

export default function CompletarConta() {
  const [email, setEmail] = useState('')
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [conf, setConf] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (nova !== conf) { setErro('As senhas não conferem.'); return }
    setLoading(true); setErro('')
    try {
      const r = await fetch('/api/conta/completar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senhaAtual: atual, novaSenha: nova }) })
      const d = await r.json().catch(() => ({}))
      if (r.ok) { await signOut({ redirect: false }); window.location.href = '/admin/login'; return }
      setErro(d.error || 'Não foi possível salvar.')
    } catch { setErro('Erro de conexão. Tente novamente.') }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <Image src="/logo.png" alt="CCCN" width={64} height={64} className="rounded-full mb-4" />
          <h1 className="font-display text-[1.6rem] text-[#f0ede8]">Complete sua conta</h1>
          <p className="font-body text-[0.8rem] text-[#888480] mt-2 text-center">Para continuar, cadastre seu e-mail (usado para redefinir a senha) e crie uma nova senha segura. Depois você entra de novo.</p>
        </div>
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="seu e-mail" autoComplete="email" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77]" />
          <input type="password" value={atual} onChange={e => setAtual(e.target.value)} required placeholder="senha atual" autoComplete="current-password" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77]" />
          <input type="password" value={nova} onChange={e => setNova(e.target.value)} required placeholder="nova senha (mín. 10, letras e números)" autoComplete="new-password" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77]" />
          <input type="password" value={conf} onChange={e => setConf(e.target.value)} required placeholder="repita a nova senha" autoComplete="new-password" className="bg-[#111] border border-[rgba(240,237,232,0.12)] text-[#f0ede8] font-body text-[0.9rem] px-4 py-3 outline-none focus:border-[#c8b99a] transition-colors rounded-md placeholder:text-[#807c77]" />
          {erro && <p className="font-body text-[0.8rem] text-red-400 text-center bg-red-500/[0.06] px-3 py-2 rounded-md">{erro}</p>}
          <button type="submit" disabled={loading} className="mt-2 py-3 bg-[#c8b99a] text-[#0a0a0a] font-body font-medium text-[0.72rem] tracking-widest uppercase rounded-md hover:bg-[#d4c8b0] transition-colors disabled:opacity-60">{loading ? 'Salvando...' : 'Salvar e continuar'}</button>
        </form>
        <button onClick={async () => { await signOut({ redirect: false }); window.location.href = '/admin/login' }} className="block mx-auto mt-6 font-body text-[0.75rem] text-[#888480] hover:text-[#c8b99a] transition-colors">Sair</button>
      </div>
    </div>
  )
}
