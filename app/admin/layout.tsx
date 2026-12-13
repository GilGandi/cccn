import type { Metadata } from 'next'
import AdminProviders from './providers'
import AdminShell from '@/components/admin/AdminShell'

export const metadata: Metadata = {
  title: { absolute: 'Admin — CCCN' },
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProviders>
      <AdminShell>{children}</AdminShell>
    </AdminProviders>
  )
}
