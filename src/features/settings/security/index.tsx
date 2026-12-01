import { useState } from 'react'
import { loadGoogleOAuthConfig, saveGoogleOAuthConfig } from '@/core/storage'
import { toast } from 'sonner'
import { useVaultStore } from '@/stores/vault-store'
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

  return (
    <ContentSection
      title='Security & Cloud'
      desc='Configure idle lock timeouts, clipboard clearing, and Google Drive OAuth identifiers for self-hosted forks.'
    >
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

        <form onSubmit={handleSaveOAuth} className='flex flex-col gap-4'>
          <div className='flex flex-col gap-1'>
            <h4 className='text-sm font-medium'>Google Drive OAuth Config</h4>
            <p className='text-xs text-muted-foreground'>
              Public Google Cloud Client ID, Project Number (App ID), and Picker
              API key. Required when self-hosting or forking on your own origin.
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
    </ContentSection>
  )
}
