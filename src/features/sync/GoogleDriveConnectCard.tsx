import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Cloud, FileKey2, FolderSearch, LockOpen } from 'lucide-react'
import { toast } from 'sonner'
import {
  forgetRememberedVault,
  getRememberedMeta,
  type RememberDuration,
  type RememberedVaultMeta,
  rememberVaultCredentials,
  unlockFromRememberedCache,
} from '@/core/cache'
import { type RememberProtectionMode } from '@/core/crypto'
import { unlockDatabase } from '@/core/kdbx'
import {
  GoogleDriveClient,
  loadGoogleOAuthConfig,
  pickDriveKdbxFile,
  type RemoteFileMetadata,
  requestGoogleAccessToken,
} from '@/core/storage'
import { useDriveStore } from '@/stores/drive-store'
import { useVaultStore } from '@/stores/vault-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import {
  RememberedSessionBanner,
  RememberMeFields,
} from '@/features/unlock/RememberMeControls'

export function GoogleDriveConnectCard() {
  const navigate = useNavigate()
  const openVault = useVaultStore((s) => s.openVault)
  const { slots, setSlotToken, setSlotFile, clearSlot } = useDriveStore()
  const primary = slots.primary

  const [pickedMeta, setPickedMeta] = useState<RemoteFileMetadata | null>(
    primary.selectedFile
  )
  const [pickedBytes, setPickedBytes] = useState<ArrayBuffer | null>(null)
  const [password, setPassword] = useState('')
  const [keyFile, setKeyFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const [rememberDuration, setRememberDuration] =
    useState<RememberDuration>('off')
  const [rememberMode, setRememberMode] =
    useState<RememberProtectionMode>('pin')
  const [rememberPin, setRememberPin] = useState('')
  const [rememberedMeta, setRememberedMeta] =
    useState<RememberedVaultMeta | null>(null)

  const driveVaultId = pickedMeta ? `gdrive:${pickedMeta.id}` : null

  useEffect(() => {
    let active = true
    if (!driveVaultId) return
    void getRememberedMeta(driveVaultId).then((meta) => {
      if (active) setRememberedMeta(meta)
    })
    return () => {
      active = false
    }
  }, [driveVaultId])

  async function handleSignIn() {
    setError(null)
    setIsBusy(true)
    try {
      const config = loadGoogleOAuthConfig()
      const { accessToken, expiresAt } = await requestGoogleAccessToken(
        config,
        'select_account'
      )
      setSlotToken('primary', accessToken, expiresAt)
      toast.success('Connected to Google Drive')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    } finally {
      setIsBusy(false)
    }
  }

  async function handlePickFile() {
    if (!primary.accessToken) return
    setError(null)
    setIsBusy(true)
    try {
      const config = loadGoogleOAuthConfig()
      const picked = await pickDriveKdbxFile(primary.accessToken, config)
      if (!picked) return
      const client = new GoogleDriveClient({ accessToken: primary.accessToken })
      const opened = await client.openFile(picked.id)
      setSlotFile('primary', opened.metadata)
      setPickedMeta(opened.metadata)
      setPickedBytes(opened.bytes)
      toast.success(`Loaded ${opened.metadata.name} from Drive`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not open selected Google Drive file.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function handleUnlockDriveFile(event: React.FormEvent) {
    event.preventDefault()
    if (!pickedBytes || !pickedMeta || !driveVaultId) return
    setError(null)
    setIsBusy(true)
    try {
      const keyBytes = keyFile
        ? new Uint8Array(await keyFile.arrayBuffer())
        : null
      const credentials = { password, keyFile: keyBytes }
      const db = await unlockDatabase(pickedBytes, credentials)

      if (rememberDuration !== 'off') {
        await rememberVaultCredentials({
          vaultId: driveVaultId,
          label: pickedMeta.name,
          duration: rememberDuration,
          mode: rememberMode,
          pin: rememberPin,
          credentials,
        })
      }

      openVault({
        db,
        fileName: pickedMeta.name,
        sourceKind: 'gdrive',
        sourceId: pickedMeta.id,
        baseRevision: pickedMeta.headRevisionId,
        lastSha256: pickedMeta.sha256Checksum ?? null,
        lastModifiedTime: pickedMeta.modifiedTime || null,
        fileSize: pickedMeta.size,
        credentials,
      })
      toast.success(`Unlocked ${pickedMeta.name}`)
      await navigate({ to: '/vault' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.')
    } finally {
      setIsBusy(false)
    }
  }

  async function handleResumeDriveCache(pin?: string) {
    if (!pickedBytes || !pickedMeta || !driveVaultId) return
    setError(null)
    setIsBusy(true)
    try {
      const credentials = await unlockFromRememberedCache({
        vaultId: driveVaultId,
        pin,
      })
      const db = await unlockDatabase(pickedBytes, credentials)
      openVault({
        db,
        fileName: pickedMeta.name,
        sourceKind: 'gdrive',
        sourceId: pickedMeta.id,
        baseRevision: pickedMeta.headRevisionId,
        lastSha256: pickedMeta.sha256Checksum ?? null,
        lastModifiedTime: pickedMeta.modifiedTime || null,
        fileSize: pickedMeta.size,
        credentials,
      })
      toast.success(`Resumed ${pickedMeta.name}`)
      await navigate({ to: '/vault' })
    } catch (err) {
      setRememberedMeta(await getRememberedMeta(driveVaultId))
      setError(
        err instanceof Error ? err.message : 'Failed to resume session.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      {error && (
        <Alert variant='destructive' role='alert'>
          <AlertTitle>Google Drive Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!primary.accessToken ? (
        <div className='flex flex-col gap-3 rounded-lg border border-dashed p-4'>
          <p className='text-sm text-muted-foreground'>
            Sign in with Google using the non-sensitive{' '}
            <code className='font-mono text-xs'>drive.file</code> scope so Kepo
            only accesses `.kdbx` files you explicitly select.
          </p>
          <Button
            type='button'
            disabled={isBusy}
            onClick={() => void handleSignIn()}
          >
            <Cloud data-icon='inline-start' />
            {isBusy ? 'Connecting...' : 'Sign in with Google'}
          </Button>
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <Badge variant='secondary'>Connected to Google Drive</Badge>
            <div className='flex items-center gap-2'>
              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={isBusy}
                onClick={() => void handlePickFile()}
              >
                <FolderSearch data-icon='inline-start' />
                Pick .kdbx from Drive
              </Button>
              <Button
                type='button'
                size='sm'
                variant='ghost'
                onClick={() => {
                  clearSlot('primary')
                  setPickedMeta(null)
                  setPickedBytes(null)
                  setRememberedMeta(null)
                }}
              >
                Disconnect
              </Button>
            </div>
          </div>

          {pickedMeta && pickedBytes && (
            <form
              onSubmit={handleUnlockDriveFile}
              className='flex flex-col gap-3 rounded-lg border p-3'
            >
              <div className='flex items-center justify-between text-xs text-muted-foreground'>
                <span className='font-medium text-foreground'>
                  {pickedMeta.name}
                </span>
                <span className='font-mono'>
                  {(pickedMeta.size / 1024).toFixed(1)} KB
                </span>
              </div>

              {rememberedMeta && (
                <RememberedSessionBanner
                  meta={rememberedMeta}
                  isBusy={isBusy}
                  onResume={handleResumeDriveCache}
                  onForget={async () => {
                    if (!driveVaultId) return
                    await forgetRememberedVault(driveVaultId)
                    setRememberedMeta(null)
                    toast.success('Cached key purged.')
                  }}
                />
              )}

              <div className='flex flex-col gap-1.5'>
                <Label htmlFor='gdrive-unlock-password'>Master Password</Label>
                <PasswordInput
                  id='gdrive-unlock-password'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder='Enter master password'
                />
              </div>

              <div className='flex flex-col gap-1.5'>
                <Label htmlFor='gdrive-unlock-keyfile'>
                  Key File (Optional)
                </Label>
                <Input
                  id='gdrive-unlock-keyfile'
                  type='file'
                  onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)}
                />
                {keyFile && (
                  <span className='flex items-center gap-1 text-xs text-muted-foreground'>
                    <FileKey2 className='size-3.5' />
                    {keyFile.name}
                  </span>
                )}
              </div>

              <RememberMeFields
                idPrefix='gdrive'
                duration={rememberDuration}
                onDurationChange={setRememberDuration}
                mode={rememberMode}
                onModeChange={setRememberMode}
                pin={rememberPin}
                onPinChange={setRememberPin}
              />

              <Button type='submit' disabled={isBusy}>
                <LockOpen data-icon='inline-start' />
                {isBusy ? 'Decrypting...' : 'Unlock Drive Vault'}
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
