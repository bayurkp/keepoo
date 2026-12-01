import { useEffect, useMemo, useState } from 'react'
import { mergeDatabaseBytes, saveDatabase } from '@/core/kdbx'
import {
  compareVaultTargets,
  formatBytes,
  GoogleDriveClient,
  loadGoogleOAuthConfig,
  pickDriveKdbxFile,
  requestGoogleAccessToken,
  sha256Hex,
  truncateHash,
  type VaultComparisonStatus,
  type VaultTargetSummary,
} from '@/core/storage'
import {
  ArrowLeftRight,
  Cloud,
  CloudUpload,
  FolderSearch,
  GitMerge,
  HardDrive,
  PlusCircle,
} from 'lucide-react'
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

function statusBadgeProps(status: VaultComparisonStatus): {
  label: string
  className: string
} {
  switch (status) {
    case 'identical':
      return {
        label: 'Identical',
        className:
          'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
      }
    case 'primary-newer':
      return {
        label: 'Primary Newer',
        className:
          'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400',
      }
    case 'backup-newer':
      return {
        label: 'Backup Newer',
        className:
          'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400',
      }
    case 'diverged':
      return {
        label: 'Diverged',
        className: 'border-destructive/20 bg-destructive/10 text-destructive',
      }
    case 'incomplete':
      return {
        label: 'Select Backup Target',
        className: '',
      }
  }
}

export function BackupCompareView() {
  const vault = useVaultStore()
  const {
    slots,
    setSlotToken,
    setSlotFile,
    clearSlot,
    pushPrimaryToBackupDrive,
    createBackupOnDrive,
  } = useDriveStore()

  const backupDrive = slots.backup
  const [localBackupMeta, setLocalBackupMeta] =
    useState<VaultTargetSummary | null>(null)
  const [localBackupBytes, setLocalBackupBytes] = useState<ArrayBuffer | null>(
    null
  )
  const [livePrimaryDigest, setLivePrimaryDigest] = useState<{
    revision: number
    size: number
    sha256: string
  } | null>(null)
  const [overwriteConfirmOpen, setOverwriteConfirmOpen] = useState(false)
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    let active = true
    if (!vault.db) return
    const rev = vault.revision
    void saveDatabase(vault.db).then(async (bytes) => {
      const sha256 = await sha256Hex(bytes)
      if (active) {
        setLivePrimaryDigest({ revision: rev, size: bytes.byteLength, sha256 })
      }
    })
    return () => {
      active = false
    }
  }, [vault.db, vault.revision])

  const currentDigest =
    vault.db && livePrimaryDigest?.revision === vault.revision
      ? livePrimaryDigest
      : null

  const primarySummary: VaultTargetSummary | null = useMemo(() => {
    if (!vault.db) return null
    return {
      label: vault.fileName || 'Active Vault',
      sourceKind: vault.sourceKind ?? 'local',
      size: currentDigest?.size ?? vault.fileSize,
      modifiedTime: vault.lastModifiedTime,
      sha256: currentDigest?.sha256 ?? vault.lastSha256,
      revision: vault.baseRevision,
    }
  }, [vault, currentDigest])

  const backupSummary: VaultTargetSummary | null = useMemo(() => {
    if (backupDrive.selectedFile) {
      return {
        label: backupDrive.selectedFile.name,
        sourceKind: 'gdrive',
        size: backupDrive.selectedFile.size,
        modifiedTime: backupDrive.selectedFile.modifiedTime || null,
        sha256: backupDrive.selectedFile.sha256Checksum ?? null,
        revision: backupDrive.selectedFile.headRevisionId,
      }
    }
    return localBackupMeta
  }, [backupDrive.selectedFile, localBackupMeta])

  const comparison = useMemo(
    () => compareVaultTargets(primarySummary, backupSummary),
    [primarySummary, backupSummary]
  )
  const badge = statusBadgeProps(comparison.status)

  async function handleConnectBackupDrive() {
    setIsBusy(true)
    try {
      const config = loadGoogleOAuthConfig()
      const { accessToken, expiresAt } = await requestGoogleAccessToken(
        config,
        'select_account'
      )
      setSlotToken('backup', accessToken, expiresAt)
      setLocalBackupMeta(null)
      setLocalBackupBytes(null)
      toast.success('Connected backup Google Drive account.')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to connect backup Drive.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function handlePickBackupDriveFile() {
    if (!backupDrive.accessToken) return
    setIsBusy(true)
    try {
      const config = loadGoogleOAuthConfig()
      const picked = await pickDriveKdbxFile(backupDrive.accessToken, config)
      if (!picked) return
      const client = new GoogleDriveClient({
        accessToken: backupDrive.accessToken,
      })
      const meta = await client.getMetadata(picked.id)
      setSlotFile('backup', meta)
      setLocalBackupMeta(null)
      setLocalBackupBytes(null)
      toast.success(`Selected backup file ${meta.name}`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to read backup Drive file.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function handleLocalBackupUpload(file: File | null) {
    if (!file) return
    const bytes = await file.arrayBuffer()
    const sha256 = await sha256Hex(bytes)
    clearSlot('backup')
    setLocalBackupBytes(bytes)
    setLocalBackupMeta({
      label: file.name,
      sourceKind: 'local',
      size: bytes.byteLength,
      modifiedTime: new Date(file.lastModified).toISOString(),
      sha256,
      revision: null,
    })
  }

  async function handlePushBackup() {
    setIsBusy(true)
    try {
      const result = await pushPrimaryToBackupDrive()
      setOverwriteConfirmOpen(false)
      if (result.status === 'saved') {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCreateNewDriveBackup() {
    const base = (vault.fileName || 'vault.kdbx').replace(/\.kdbx$/i, '')
    setIsBusy(true)
    try {
      const result = await createBackupOnDrive(`${base}-backup.kdbx`)
      if (result.status === 'saved') {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function handleMergeBackupIntoPrimary() {
    if (!vault.db || !vault.lastCredentials) {
      toast.error('Unlock a primary vault first.')
      return
    }
    setIsBusy(true)
    try {
      let bytes = localBackupBytes
      if (!bytes && backupDrive.accessToken && backupDrive.selectedFile) {
        const client = new GoogleDriveClient({
          accessToken: backupDrive.accessToken,
        })
        const opened = await client.openFile(backupDrive.selectedFile.id)
        bytes = opened.bytes
      }
      if (!bytes) {
        toast.error('Select a backup file first.')
        return
      }
      await mergeDatabaseBytes(vault.db, bytes, vault.lastCredentials)
      vault.markDirty()
      toast.success('Merged backup entries into active primary vault.')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to merge backup database.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-col gap-1'>
          <h2 className='text-xl font-semibold tracking-tight'>
            Cross-Drive Backup &amp; Comparison
          </h2>
          <p className='text-sm text-muted-foreground'>
            Compare file size, modified time, and SHA-256 checksum across two
            Google Drives, two Drive files, or a local `.kdbx` copy.
          </p>
        </div>
        <Badge variant='outline' className={badge.className}>
          <ArrowLeftRight className='me-1.5 size-3.5' />
          {badge.label}
        </Badge>
      </div>

      <div className='grid gap-4 md:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <HardDrive className='size-4' />
              <span>Primary Vault</span>
            </CardTitle>
            <CardDescription>
              {primarySummary
                ? primarySummary.label
                : 'No primary vault unlocked yet'}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col gap-2 text-xs'>
            <div className='flex justify-between'>
              <span className='text-muted-foreground'>Size</span>
              <span className='font-mono tabular-nums'>
                {formatBytes(primarySummary?.size ?? null)}
              </span>
            </div>
            <div className='flex justify-between'>
              <span className='text-muted-foreground'>Modified</span>
              <span className='font-mono'>
                {primarySummary?.modifiedTime
                  ? new Date(primarySummary.modifiedTime).toLocaleString()
                  : 'In-memory / Local'}
              </span>
            </div>
            <div className='flex justify-between'>
              <span className='text-muted-foreground'>SHA-256</span>
              <span className='font-mono'>
                {truncateHash(primarySummary?.sha256 ?? null)}
              </span>
            </div>
            <div className='flex justify-between'>
              <span className='text-muted-foreground'>Drive Revision</span>
              <span className='font-mono'>
                {primarySummary?.revision ?? '—'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-base'>
              <Cloud className='size-4' />
              <span>Backup Target</span>
            </CardTitle>
            <CardDescription>
              {backupSummary
                ? backupSummary.label
                : 'Connect secondary Drive or choose local .kdbx'}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col gap-3 text-xs'>
            <div className='flex flex-wrap gap-2'>
              {!backupDrive.accessToken ? (
                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  disabled={isBusy}
                  onClick={() => void handleConnectBackupDrive()}
                >
                  <Cloud data-icon='inline-start' />
                  Connect Backup Google Drive
                </Button>
              ) : (
                <>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    disabled={isBusy}
                    onClick={() => void handlePickBackupDriveFile()}
                  >
                    <FolderSearch data-icon='inline-start' />
                    Pick Backup File
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    disabled={isBusy || !vault.db}
                    onClick={() => void handleCreateNewDriveBackup()}
                  >
                    <PlusCircle data-icon='inline-start' />
                    Create New Backup
                  </Button>
                </>
              )}
            </div>

            <div className='flex flex-col gap-1'>
              <Label htmlFor='backup-local-file' className='text-xs'>
                Or compare with local .kdbx
              </Label>
              <Input
                id='backup-local-file'
                type='file'
                accept='.kdbx'
                onChange={(e) =>
                  void handleLocalBackupUpload(e.target.files?.[0] ?? null)
                }
              />
            </div>

            <Separator />

            <div className='flex flex-col gap-1.5'>
              <div className='flex justify-between'>
                <span className='text-muted-foreground'>Size</span>
                <span className='font-mono tabular-nums'>
                  {formatBytes(backupSummary?.size ?? null)}
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-muted-foreground'>Size Delta</span>
                <span className='font-mono tabular-nums'>
                  {comparison.sizeDeltaBytes === null
                    ? '—'
                    : `${comparison.sizeDeltaBytes >= 0 ? '+' : ''}${comparison.sizeDeltaBytes} B`}
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-muted-foreground'>Modified</span>
                <span className='font-mono'>
                  {backupSummary?.modifiedTime
                    ? new Date(backupSummary.modifiedTime).toLocaleString()
                    : '—'}
                </span>
              </div>
              <div className='flex justify-between'>
                <span className='text-muted-foreground'>SHA-256</span>
                <span className='font-mono'>
                  {truncateHash(backupSummary?.sha256 ?? null)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <Button
          type='button'
          disabled={
            isBusy ||
            !vault.db ||
            !backupDrive.selectedFile ||
            comparison.status === 'identical'
          }
          onClick={() => setOverwriteConfirmOpen(true)}
        >
          <CloudUpload data-icon='inline-start' />
          Push Primary to Backup
        </Button>

        <Button
          type='button'
          variant='outline'
          disabled={isBusy || !vault.db || !backupSummary}
          onClick={() => void handleMergeBackupIntoPrimary()}
        >
          <GitMerge data-icon='inline-start' />
          Merge Backup into Primary
        </Button>
      </div>

      <AlertDialog
        open={overwriteConfirmOpen}
        onOpenChange={setOverwriteConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Overwrite Backup Target?</AlertDialogTitle>
            <AlertDialogDescription>
              The backup file checksum differs from your primary vault. This
              replaces{' '}
              <span className='font-medium'>{backupSummary?.label}</span> with
              your current primary `.kdbx` bytes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handlePushBackup()}>
              Confirm Overwrite
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
