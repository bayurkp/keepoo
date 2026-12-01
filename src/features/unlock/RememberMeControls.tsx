import { useState } from 'react'
import { KeyRound, ShieldAlert, Trash2 } from 'lucide-react'
import { type RememberDuration, type RememberedVaultMeta } from '@/core/cache'
import {
  isWebAuthnPrfSupported,
  type RememberProtectionMode,
} from '@/core/crypto'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'

interface RememberMeFieldsProps {
  duration: RememberDuration
  onDurationChange: (duration: RememberDuration) => void
  mode: RememberProtectionMode
  onModeChange: (mode: RememberProtectionMode) => void
  pin: string
  onPinChange: (pin: string) => void
  idPrefix: string
}

export function RememberMeFields({
  duration,
  onDurationChange,
  mode,
  onModeChange,
  pin,
  onPinChange,
  idPrefix,
}: RememberMeFieldsProps) {
  const passkeySupported = isWebAuthnPrfSupported()

  return (
    <div className='flex flex-col gap-3 rounded-lg border bg-muted/30 p-3'>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor={`${idPrefix}-remember-duration`}>Remember Me</Label>
          <select
            id={`${idPrefix}-remember-duration`}
            value={duration}
            onChange={(e) =>
              onDurationChange(e.target.value as RememberDuration)
            }
            className='h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden'
          >
            <option value='off'>Off (always ask master password)</option>
            <option value='1d'>1 day (24 hours)</option>
            <option value='7d'>7 days (1 week)</option>
          </select>
        </div>

        {duration !== 'off' && (
          <div className='flex flex-col gap-1.5'>
            <Label htmlFor={`${idPrefix}-remember-mode`}>
              Cache Protection
            </Label>
            <select
              id={`${idPrefix}-remember-mode`}
              value={mode}
              onChange={(e) =>
                onModeChange(e.target.value as RememberProtectionMode)
              }
              className='h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden'
            >
              <option value='pin'>Quick PIN (Recommended)</option>
              {passkeySupported && (
                <option value='passkey'>Passkey (WebAuthn)</option>
              )}
              <option value='device-key'>Auto-unlock (Device Key)</option>
            </select>
          </div>
        )}
      </div>

      {duration !== 'off' && mode === 'pin' && (
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor={`${idPrefix}-quick-pin`}>
            Quick PIN (4+ characters)
          </Label>
          <PasswordInput
            id={`${idPrefix}-quick-pin`}
            value={pin}
            onChange={(e) => onPinChange(e.target.value)}
            placeholder='Enter Quick PIN to protect cached key'
            autoComplete='off'
          />
        </div>
      )}

      {duration !== 'off' && mode === 'device-key' && (
        <Alert variant='destructive'>
          <ShieldAlert className='size-4' />
          <AlertTitle>Auto-unlock trade-off</AlertTitle>
          <AlertDescription>
            Anyone with access to this browser profile can reopen this vault
            without a password or PIN until expiry or manual purge.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

interface RememberedSessionBannerProps {
  meta: RememberedVaultMeta
  isBusy: boolean
  onResume: (pin?: string) => Promise<void>
  onForget: () => Promise<void>
}

export function RememberedSessionBanner({
  meta,
  isBusy,
  onResume,
  onForget,
}: RememberedSessionBannerProps) {
  const [pin, setPin] = useState('')
  const expiresLabel = new Date(meta.expiresAt).toLocaleString()

  const resumeLabel =
    meta.mode === 'pin'
      ? 'Resume with Quick PIN'
      : meta.mode === 'passkey'
        ? 'Resume with Passkey'
        : 'Auto-Unlock Now'

  return (
    <div className='flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex items-center gap-2'>
          <KeyRound className='size-4 text-primary' />
          <span className='text-sm font-medium'>
            Remembered session available
          </span>
        </div>
        <Badge variant='secondary' className='font-mono text-xs'>
          Expires {expiresLabel}
        </Badge>
      </div>

      {meta.mode === 'pin' && (
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor='resume-quick-pin'>Enter Quick PIN</Label>
          <PasswordInput
            id='resume-quick-pin'
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder='Quick PIN'
          />
        </div>
      )}

      <div className='flex flex-wrap items-center gap-2'>
        <Button
          type='button'
          size='sm'
          disabled={isBusy || (meta.mode === 'pin' && !pin)}
          onClick={() => void onResume(meta.mode === 'pin' ? pin : undefined)}
        >
          {resumeLabel}
        </Button>
        <Button
          type='button'
          size='sm'
          variant='ghost'
          disabled={isBusy}
          onClick={() => void onForget()}
        >
          <Trash2 data-icon='inline-start' />
          Forget Cached Key
        </Button>
      </div>
    </div>
  )
}
