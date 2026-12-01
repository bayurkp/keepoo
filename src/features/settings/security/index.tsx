import { useEffect, useState } from 'react'
import {
  forgetRememberedVault,
  listRememberedVaults,
  purgeAllRememberedVaults,
  type RememberedVaultMeta,
} from '@/core/cache'
import { loadGoogleOAuthConfig, saveGoogleOAuthConfig } from '@/core/storage'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ContentSection } from '../components/content-section'

export function SettingsSecurity() {
  const { securitySettings, updateSecuritySettings } = useVaultStore()
  const [autoLockSeconds, setAutoLockSeconds] = useState(
    String(securitySettings.autoLockSeconds)
  )
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState(
    String(securitySettings.clipboardClearSeconds)
  )

  const initialOAuth = loadGoogleOAuthConfig()
  const [clientId, setClientId] = useState(initialOAuth.clientId)
  const [appId, setAppId] = useState(initialOAuth.appId)
  const [apiKey, setApiKey] = useState(initialOAuth.apiKey)

  const [cachedSessions, setCachedSessions] = useState<RememberedVaultMeta[]>(
    []
  )
  const [purgeConfirmOpen, setPurgeConfirmOpen] = useState(false)

  useEffect(() => {
    let active = true
    void listRememberedVaults().then((list) => {
      if (active) setCachedSessions(list)
    })
    return () => {
      active = false
    }
  }, [])

  function handleSaveTimeouts(event: React.FormEvent) {
    event.preventDefault()
    updateSecuritySettings({
      autoLockSeconds: Number(autoLockSeconds),
      clipboardClearSeconds: Number(clipboardClearSeconds),
    })
    toast.success('Security timeouts updated.')
  }

  function handleSaveOAuth(event: React.FormEvent) {
    event.preventDefault()
    saveGoogleOAuthConfig({ clientId, appId, apiKey })
    toast.success('Google OAuth configuration saved locally.')
  }

  async function handleForgetOne(vaultId: string) {
    await forgetRememberedVault(vaultId)
    setCachedSessions(await listRememberedVaults())
    toast.success('Removed cached vault key.')
  }

  async function handlePurgeAll() {
    await purgeAllRememberedVaults()
    setCachedSessions([])
    setPurgeConfirmOpen(false)
    toast.success('Purged all Remember Me cached keys.')
  }

  return (
    <ContentSection
      title='Security & Cloud'
      desc='Configure idle lock timeouts, encrypted Remember Me caches, and Google Drive OAuth identifiers.'
    >
      <>
        <div className='flex flex-col gap-6'>
          <form onSubmit={handleSaveTimeouts} className='flex flex-col gap-4'>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor='auto-lock-seconds'>
                Auto-Lock Idle Timeout (seconds, min 30)
              </Label>
              <Input
                id='auto-lock-seconds'
                type='number'
                min={30}
                max={3600}
                value={autoLockSeconds}
                onChange={(e) => setAutoLockSeconds(e.target.value)}
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor='clipboard-seconds'>
                Clipboard Auto-Clear (seconds, min 5)
              </Label>
              <Input
                id='clipboard-seconds'
                type='number'
                min={5}
                max={300}
                value={clipboardClearSeconds}
                onChange={(e) => setClipboardClearSeconds(e.target.value)}
              />
            </div>
            <Button type='submit' className='w-fit'>
              Save Timeouts
            </Button>
          </form>

          <Separator />

          <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='flex flex-col gap-0.5'>
                <h4 className='text-sm font-medium'>
                  Remember Me Cached Keys ({cachedSessions.length})
                </h4>
                <p className='text-xs text-muted-foreground'>
                  AES-256-GCM wrapped credentials stored locally in IndexedDB
                  with bounded TTL.
                </p>
              </div>
              <Button
                type='button'
                size='sm'
                variant='destructive'
                disabled={cachedSessions.length === 0}
                onClick={() => setPurgeConfirmOpen(true)}
              >
                <Trash2 data-icon='inline-start' />
                Purge All Cached Keys
              </Button>
            </div>

            {cachedSessions.length === 0 ? (
              <p className='text-xs text-muted-foreground'>
                No active Remember Me sessions cached in this browser.
              </p>
            ) : (
              <div className='flex flex-col gap-2'>
                {cachedSessions.map((item) => (
                  <div
                    key={item.vaultId}
                    className='flex items-center justify-between gap-2 rounded-md border p-2.5 text-xs'
                  >
                    <div className='flex flex-col gap-0.5'>
                      <span className='font-medium'>{item.label}</span>
                      <span className='font-mono text-muted-foreground'>
                        Expires {new Date(item.expiresAt).toLocaleString()}
                      </span>
                    </div>
                    <div className='flex items-center gap-2'>
                      <Badge variant='outline'>{item.mode}</Badge>
                      <Button
                        type='button'
                        size='sm'
                        variant='ghost'
                        onClick={() => void handleForgetOne(item.vaultId)}
                      >
                        Forget
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Separator />

          <form onSubmit={handleSaveOAuth} className='flex flex-col gap-4'>
            <div className='flex flex-col gap-1'>
              <h4 className='text-sm font-medium'>Google Drive OAuth Config</h4>
              <p className='text-xs text-muted-foreground'>
                Public Google Cloud Client ID, Project Number (App ID), and
                Picker API key. Required when self-hosting or forking on your
                own origin.
              </p>
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor='google-client-id'>OAuth Client ID</Label>
              <Input
                id='google-client-id'
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder='1234567890-xxxx.apps.googleusercontent.com'
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor='google-app-id'>Project Number (App ID)</Label>
              <Input
                id='google-app-id'
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder='1234567890'
              />
            </div>
            <div className='flex flex-col gap-1.5'>
              <Label htmlFor='google-api-key'>Picker API Key</Label>
              <Input
                id='google-api-key'
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder='AIza...'
              />
            </div>
            <Button type='submit' variant='outline' className='w-fit'>
              Save OAuth Config
            </Button>
          </form>
        </div>

        <AlertDialog open={purgeConfirmOpen} onOpenChange={setPurgeConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Purge all cached keys?</AlertDialogTitle>
              <AlertDialogDescription>
                This deletes every encrypted Remember Me credential from
                IndexedDB. You will need your full master password to reopen
                your vaults.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => void handlePurgeAll()}>
                Purge All
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    </ContentSection>
  )
}
