'use client'
import { usePathname } from 'next/navigation'
import AdminSidebar from '@/components/admin/AdminSidebar'
import WoodCross from '@/components/WoodCross'

// A tela de login não mostra a barra lateral nem o padding do painel.
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  if (path?.startsWith('/admin/login')) return <>{children}</>
  return (
    <div className="min-h-screen bg-[#0d0d0d] flex">
      <AdminSidebar />
      {/* pt-20 compensa a top bar fixa no mobile */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10 pt-20 lg:pt-10 overflow-auto relative">
        <WoodCross opacity={0.025} />
        <div className="relative z-10">{children}</div>
      </main>
    </div>
  )
}
