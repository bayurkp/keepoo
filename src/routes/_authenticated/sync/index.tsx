import { createFileRoute } from '@tanstack/react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AppPageShell } from '@/components/layout/app-page-shell'
import { BackupCompareView } from '@/features/backup/BackupCompareView'
import { GoogleDriveConnectCard } from '@/features/sync/GoogleDriveConnectCard'

export const Route = createFileRoute('/_authenticated/sync/')({
  component: () => (
    <AppPageShell>
      <div className='flex flex-col gap-6'>
        <div className='flex flex-col gap-1'>
          <h1 className='text-2xl font-bold tracking-tight'>
            Sync &amp; Cross-Drive Backup
          </h1>
          <p className='text-sm text-muted-foreground'>
            Open your primary vault from Google Drive and compare or back up to
            a secondary Drive or local file.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Primary Google Drive Connection</CardTitle>
            <CardDescription>
              Uses non-sensitive drive.file access via Google Picker.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoogleDriveConnectCard />
          </CardContent>
        </Card>

        <BackupCompareView />
      </div>
    </AppPageShell>
  ),
})
