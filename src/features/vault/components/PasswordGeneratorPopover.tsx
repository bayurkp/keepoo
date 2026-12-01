import { useState } from 'react'
import { generatePassword } from '@/core/kdbx'
import { Check, Dices, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

interface PasswordGeneratorPopoverProps {
  onApply: (password: string) => void
}

export function PasswordGeneratorPopover({
  onApply,
}: PasswordGeneratorPopoverProps) {
  const [open, setOpen] = useState(false)
  const [length, setLength] = useState(20)
  const [upper, setUpper] = useState(true)
  const [lower, setLower] = useState(true)
  const [digits, setDigits] = useState(true)
  const [symbols, setSymbols] = useState(true)
  const [preview, setPreview] = useState(() =>
    generatePassword({
      length: 20,
      upper: true,
      lower: true,
      digits: true,
      symbols: true,
    })
  )

  function regenerate(next?: {
    length?: number
    upper?: boolean
    lower?: boolean
    digits?: boolean
    symbols?: boolean
  }) {
    const opts = {
      length: next?.length ?? length,
      upper: next?.upper ?? upper,
      lower: next?.lower ?? lower,
      digits: next?.digits ?? digits,
      symbols: next?.symbols ?? symbols,
    }
    if (!opts.upper && !opts.lower && !opts.digits && !opts.symbols) {
      return
    }
    setPreview(generatePassword(opts))
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type='button' variant='outline' size='sm'>
          <Dices data-icon='inline-start' />
          Generate
        </Button>
      </PopoverTrigger>
      <PopoverContent className='flex w-72 flex-col gap-3' align='end'>
        <div className='flex items-center justify-between gap-2'>
          <span className='text-sm font-medium'>Password Generator</span>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Regenerate password'
            onClick={() => regenerate()}
          >
            <RefreshCw />
          </Button>
        </div>

        <code className='rounded-md border bg-muted px-2.5 py-2 font-mono text-xs break-all select-all'>
          {preview}
        </code>

        <div className='flex items-center justify-between gap-2'>
          <Label htmlFor='gen-length' className='text-xs'>
            Length ({length})
          </Label>
          <Input
            id='gen-length'
            type='number'
            min={8}
            max={128}
            value={length}
            className='h-8 w-20 font-mono text-xs'
            onChange={(e) => {
              const next = Math.min(
                128,
                Math.max(8, Number(e.target.value) || 8)
              )
              setLength(next)
              regenerate({ length: next })
            }}
          />
        </div>

        <div className='grid grid-cols-2 gap-2 text-xs'>
          <label className='flex items-center gap-2'>
            <Checkbox
              checked={upper}
              onCheckedChange={(v) => {
                const val = v === true
                setUpper(val)
                regenerate({ upper: val })
              }}
            />
            <span>A-Z</span>
          </label>
          <label className='flex items-center gap-2'>
            <Checkbox
              checked={lower}
              onCheckedChange={(v) => {
                const val = v === true
                setLower(val)
                regenerate({ lower: val })
              }}
            />
            <span>a-z</span>
          </label>
          <label className='flex items-center gap-2'>
            <Checkbox
              checked={digits}
              onCheckedChange={(v) => {
                const val = v === true
                setDigits(val)
                regenerate({ digits: val })
              }}
            />
            <span>0-9</span>
          </label>
          <label className='flex items-center gap-2'>
            <Checkbox
              checked={symbols}
              onCheckedChange={(v) => {
                const val = v === true
                setSymbols(val)
                regenerate({ symbols: val })
              }}
            />
            <span>Symbols</span>
          </label>
        </div>

        <Button
          type='button'
          size='sm'
          onClick={() => {
            onApply(preview)
            setOpen(false)
          }}
        >
          <Check data-icon='inline-start' />
          Use Password
        </Button>
      </PopoverContent>
    </Popover>
  )
}
