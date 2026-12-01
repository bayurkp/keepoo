import { useEffect, useState } from 'react'
import {
  computeTotpCode,
  type FieldReader,
  hasTotp,
  readTotp,
  totpSecondsLeft,
} from '@/core/kdbx'
import { Copy, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface TotpBadgeProps {
  readField: FieldReader
  onCopy: (code: string) => void
}

function TotpLiveDisplay({
  otpRaw,
  secretRaw,
  readField,
  onCopy,
}: {
  otpRaw: string
  secretRaw: string
  readField: FieldReader
  onCopy: (code: string) => void
}) {
  const [state, setState] = useState<{
    code: string
    secondsLeft: number
  } | null>(null)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setInterval> | null = null

    void readTotp(readField).then((config) => {
      if (!active || !config) return
      const tick = async () => {
        const now = Date.now()
        const code = await computeTotpCode(config, now)
        if (!active) return
        setState({ code, secondsLeft: totpSecondsLeft(config, now) })
      }
      void tick()
      timer = setInterval(() => void tick(), 1000)
    })

    return () => {
      active = false
      if (timer !== null) clearInterval(timer)
    }
  }, [otpRaw, secretRaw, readField])

  if (!state) return null

  return (
    <div className='flex items-center justify-between gap-2 rounded-md border bg-muted/40 p-2.5'>
      <div className='flex items-center gap-2'>
        <ShieldCheck className='size-4 text-primary' />
        <div className='flex flex-col'>
          <span className='text-xs text-muted-foreground'>One-Time Code</span>
          <span className='font-mono text-lg font-semibold tracking-widest tabular-nums'>
            {state.code}
          </span>
        </div>
      </div>
      <div className='flex items-center gap-2'>
        <Badge variant='secondary' className='font-mono tabular-nums'>
          {state.secondsLeft}s
        </Badge>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          aria-label='Copy TOTP code'
          onClick={() => onCopy(state.code)}
        >
          <Copy />
        </Button>
      </div>
    </div>
  )
}

export function TotpBadge({ readField, onCopy }: TotpBadgeProps) {
  if (!hasTotp(readField)) return null

  const otpRaw = readField('otp')
  const secretRaw =
    readField('TimeOtp-Secret-Base32') ||
    readField('TimeOtp-Secret-Hex') ||
    readField('TimeOtp-Secret-Base64') ||
    readField('TimeOtp-Secret')

  return (
    <TotpLiveDisplay
      key={`${otpRaw}|${secretRaw}`}
      otpRaw={otpRaw}
      secretRaw={secretRaw}
      readField={readField}
      onCopy={onCopy}
    />
  )
}
