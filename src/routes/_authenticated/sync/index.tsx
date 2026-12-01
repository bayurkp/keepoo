import { createFileRoute } from '@tanstack/react-router'
import { AppPageShell } from '@/components/layout/app-page-shell'

export const Route = createFileRoute('/_authenticated/sync/')({
  component: () => (
    <AppPageShell>
      <h1 className='text-2xl font-bold tracking-tight'>Sync &amp; Backup</h1>
    </AppPageShell>
  ),
})
