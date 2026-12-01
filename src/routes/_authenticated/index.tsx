import { createFileRoute } from '@tanstack/react-router'
import { AppPageShell } from '@/components/layout/app-page-shell'
import { UnlockScreen } from '@/features/unlock/UnlockScreen'

export const Route = createFileRoute('/_authenticated/')({
  component: () => (
    <AppPageShell>
      <UnlockScreen />
    </AppPageShell>
  ),
})
