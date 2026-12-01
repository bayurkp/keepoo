import { useState } from 'react'
import { saveDatabase } from '@/core/kdbx'
import { Cloud, CloudUpload, GitMerge, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useDriveStore } from '@/stores/drive-store'
import { useVaultStore } from '@/stores/vault-store'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function DriveSyncActions() {
  const { db, sourceKind, fileName, isDirty } = useVaultStore()
  const { slots, savePrimaryToDrive, mergePrimaryAndSave, reconnectSlot } =
    useDriveStore()
  const primary = slots.primary

  const [isBusy, setIsBusy] = useState(false)
  const [conflictOpen, setConflictOpen] = useState(false)
  const [conflictMessage, setConflictMessage] = useState('')

  if (!db) return null
  if (sourceKind !== 'gdrive' && !primary.accessToken) return null

  async function handleSaveToDrive() {
    setIsBusy(true)
    try {
      const outcome = await savePrimaryToDrive()
      if (outcome.status === 'saved') {
        toast.success('Vault saved to Google Drive.')
      } else if (outcome.status === 'conflict') {
        setConflictMessage(outcome.message)
        setConflictOpen(true)
      } else if (outcome.status === 'auth-expired') {
        toast.warning('Google session expired. Click Reconnect Google.')
      } else {
        toast.error(outcome.message)
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function handleMergeAndSave() {
    setIsBusy(true)
    try {
      const outcome = await mergePrimaryAndSave()
      setConflictOpen(false)
      if (outcome.status === 'saved') {
        toast.success('Merged remote edits and saved to Google Drive.')
      } else {
        toast.error(outcome.message)
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to merge remote vault.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function handleReconnect() {
    setIsBusy(true)
    try {
      await reconnectSlot('primary', '')
      toast.success('Google Drive reconnected.')
    } catch {
      try {
        await reconnectSlot('primary', 'select_account')
        toast.success('Google Drive reconnected.')
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Google reconnect failed.'
        )
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function handleDownloadLocalCopy() {
    if (!db) return
    const bytes = await saveDatabase(db)
    const blob = new Blob([bytes], { type: 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName || 'vault-backup.kdbx'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Badge variant='outline' className='gap-1.5'>
        <Cloud className='size-3.5' />
        <span>Google Drive</span>
      </Badge>

      {primary.authExpired ? (
        <Button
          type='button'
          size='sm'
          variant='destructive'
          disabled={isBusy}
          onClick={() => void handleReconnect()}
        >
          <RefreshCw data-icon='inline-start' />
          Reconnect Google
        </Button>
      ) : (
        <Button
          type='button'
          size='sm'
          variant={isDirty ? 'default' : 'outline'}
          disabled={isBusy}
          onClick={() => void handleSaveToDrive()}
        >
          <CloudUpload data-icon='inline-start' />
          {isBusy ? 'Syncing...' : 'Save to Drive'}
        </Button>
      )}

      <AlertDialog open={conflictOpen} onOpenChange={setConflictOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Drive Revision Conflict</AlertDialogTitle>
            <AlertDialogDescription>
              {conflictMessage ||
                'Another device saved a newer version to Google Drive.'}{' '}
              Merge remote changes into your unlocked vault before saving, or
              download a local backup copy first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className='flex-wrap gap-2'>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              type='button'
              variant='outline'
              onClick={() => void handleDownloadLocalCopy()}
            >
              Download Local Copy
            </Button>
            <AlertDialogAction onClick={() => void handleMergeAndSave()}>
              <GitMerge data-icon='inline-start' />
              Merge &amp; Save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
