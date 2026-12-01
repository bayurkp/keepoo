import { createFileRoute } from '@tanstack/react-router'
import { AppPageShell } from '@/components/layout/app-page-shell'
import { VaultWorkspace } from '@/features/vault/VaultWorkspace'

export const Route = createFileRoute('/_authenticated/vault/')({
  component: () => (
    <AppPageShell>
      <VaultWorkspace />
    </AppPageShell>
  ),
})
