import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { createDatabase, unlockDatabase } from '@/core/kdbx'
import {
  Cloud,
  FileKey2,
  FolderOpen,
  KeyRound,
  LockOpen,
  PlusCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { useVaultStore } from '@/stores/vault-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PasswordInput } from '@/components/password-input'

export function UnlockScreen() {
  const navigate = useNavigate()
  const openVault = useVaultStore((s) => s.openVault)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [keyFile, setKeyFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  const [newName, setNewName] = useState('Kepo Vault')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newKeyFile, setNewKeyFile] = useState<File | null>(null)

  async function handleUnlockLocal(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedFile) {
      setError('Select a .kdbx database file first.')
      return
    }
    setError(null)
    setIsBusy(true)
    try {
      const bytes = await selectedFile.arrayBuffer()
      const keyBytes = keyFile
        ? new Uint8Array(await keyFile.arrayBuffer())
        : null
      const credentials = { password, keyFile: keyBytes }
      const db = await unlockDatabase(bytes, credentials)
      openVault({
        db,
        fileName: selectedFile.name,
        sourceKind: 'local',
        fileSize: bytes.byteLength,
        lastModifiedTime: new Date(selectedFile.lastModified).toISOString(),
        credentials,
      })
      toast.success(`Unlocked ${selectedFile.name}`)
      await navigate({ to: '/vault' })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to unlock database.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCreateVault(event: React.FormEvent) {
    event.preventDefault()
    if (!newPassword && !newKeyFile) {
      setError('Provide a master password or attach a key file.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setError(null)
    setIsBusy(true)
    try {
      const keyBytes = newKeyFile
        ? new Uint8Array(await newKeyFile.arrayBuffer())
        : null
      const credentials = { password: newPassword, keyFile: keyBytes }
      const db = await createDatabase({
        name: newName,
        password: newPassword || undefined,
        keyFile: keyBytes,
      })
      const safeName =
        (newName.trim() || 'kepo-vault').replace(/\s+/g, '-').toLowerCase() +
        '.kdbx'
      openVault({
        db,
        fileName: safeName,
        sourceKind: 'new',
        credentials,
      })
      toast.success(`Created ${db.meta.name ?? 'Kepo Vault'}`)
      await navigate({ to: '/vault' })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create database.'
      )
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className='mx-auto flex w-full max-w-xl flex-col gap-6 py-4'>
      <div className='flex flex-col gap-1'>
        <h1 className='text-2xl font-bold tracking-tight'>Unlock Vault</h1>
        <p className='text-sm text-muted-foreground'>
          All KDBX decryption runs locally in your browser. Master keys never
          leave your device.
        </p>
      </div>

      {error && (
        <Alert variant='destructive' role='alert'>
          <AlertTitle>Unable to continue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <KeyRound />
            <span>KeePass Database (.kdbx)</span>
          </CardTitle>
          <CardDescription>
            Open an existing local database, connect Google Drive, or start a
            new vault.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            defaultValue='local'
            onValueChange={() => setError(null)}
            className='flex flex-col gap-4'
          >
            <TabsList className='grid w-full grid-cols-3'>
              <TabsTrigger value='local'>Local File</TabsTrigger>
              <TabsTrigger value='create'>Create Vault</TabsTrigger>
              <TabsTrigger value='gdrive'>Google Drive</TabsTrigger>
            </TabsList>

            <TabsContent value='local'>
              <form
                onSubmit={handleUnlockLocal}
                className='flex flex-col gap-4'
              >
                <div className='flex flex-col gap-2'>
                  <Label htmlFor='kdbx-file-input'>KDBX Database File</Label>
                  <div className='flex items-center gap-2'>
                    <Input
                      id='kdbx-file-input'
                      type='file'
                      accept='.kdbx'
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </div>
                  {selectedFile && (
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                      <FolderOpen className='size-3.5' />
                      {selectedFile.name} (
                      {(selectedFile.size / 1024).toFixed(1)} KB)
                    </span>
                  )}
                </div>

                <div className='flex flex-col gap-2'>
                  <Label htmlFor='unlock-password'>Master Password</Label>
                  <PasswordInput
                    id='unlock-password'
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder='Enter master password'
                    autoComplete='current-password'
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <Label htmlFor='unlock-keyfile'>Key File (Optional)</Label>
                  <Input
                    id='unlock-keyfile'
                    type='file'
                    onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)}
                  />
                  {keyFile && (
                    <span className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                      <FileKey2 className='size-3.5' />
                      {keyFile.name}
                    </span>
                  )}
                </div>

                <Button type='submit' disabled={isBusy}>
                  <LockOpen data-icon='inline-start' />
                  {isBusy ? 'Decrypting...' : 'Unlock Vault'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value='create'>
              <form
                onSubmit={handleCreateVault}
                className='flex flex-col gap-4'
              >
                <div className='flex flex-col gap-2'>
                  <Label htmlFor='new-vault-name'>Vault Name</Label>
                  <Input
                    id='new-vault-name'
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder='Personal Vault'
                    required
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <Label htmlFor='create-password'>Master Password</Label>
                  <PasswordInput
                    id='create-password'
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder='Choose a strong master password'
                    autoComplete='new-password'
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <Label htmlFor='confirm-password'>Confirm Password</Label>
                  <PasswordInput
                    id='confirm-password'
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder='Repeat master password'
                    autoComplete='new-password'
                  />
                </div>

                <div className='flex flex-col gap-2'>
                  <Label htmlFor='create-keyfile'>Key File (Optional)</Label>
                  <Input
                    id='create-keyfile'
                    type='file'
                    onChange={(e) => setNewKeyFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <Button type='submit' disabled={isBusy}>
                  <PlusCircle data-icon='inline-start' />
                  {isBusy ? 'Creating...' : 'Create & Open Vault'}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value='gdrive'>
              <div className='flex flex-col gap-3 rounded-lg border border-dashed p-4 text-sm'>
                <div className='flex items-center gap-2 font-medium'>
                  <Cloud className='size-4' />
                  <span>Google Drive Integration</span>
                </div>
                <p className='text-muted-foreground'>
                  Open and sync `.kdbx` files directly from Google Drive using
                  the Sync &amp; Backup workspace.
                </p>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => void navigate({ to: '/sync' })}
                >
                  <Cloud data-icon='inline-start' />
                  Go to Google Drive Sync
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
