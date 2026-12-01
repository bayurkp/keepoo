import { useState } from 'react'
import {
  getEntryFieldText,
  isEntryFieldProtected,
  openableUrl,
} from '@/core/kdbx'
import { type Kdbx, type KdbxEntry } from 'kdbxweb'
import { ExternalLink, History, Paperclip, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { PasswordInput } from '@/components/password-input'
import { PasswordGeneratorPopover } from './PasswordGeneratorPopover'
import { TotpBadge } from './TotpBadge'
import {
  type CustomFieldDraft,
  type EntryDraft,
  STANDARD_ENTRY_KEYS,
} from './entry-draft'

interface EntryDetailSheetProps {
  open: boolean
  db: Kdbx
  entry: KdbxEntry | null
  isNew: boolean
  onOpenChange: (open: boolean) => void
  onSave: (draft: EntryDraft) => void
  onCopy: (secret: string, label: string) => void
  onRestoreHistory: (entry: KdbxEntry, index: number) => void
  onAttachFile: (entry: KdbxEntry, file: File) => Promise<void>
  onRemoveAttachment: (entry: KdbxEntry, name: string) => void
}

function initialCustomFields(
  entry: KdbxEntry | null,
  isNew: boolean
): CustomFieldDraft[] {
  if (!entry || isNew) return []
  const list: CustomFieldDraft[] = []
  for (const [key] of entry.fields.entries()) {
    if (STANDARD_ENTRY_KEYS.has(key)) continue
    list.push({
      key,
      value: getEntryFieldText(entry, key),
      protect: isEntryFieldProtected(entry, key),
    })
  }
  return list
}

function EntryDetailForm({
  entry,
  isNew,
  onOpenChange,
  onSave,
  onCopy,
  onRestoreHistory,
  onAttachFile,
  onRemoveAttachment,
}: Omit<EntryDetailSheetProps, 'open' | 'db'>) {
  const [title, setTitle] = useState(() =>
    entry && !isNew ? getEntryFieldText(entry, 'Title') : ''
  )
  const [username, setUsername] = useState(() =>
    entry && !isNew ? getEntryFieldText(entry, 'UserName') : ''
  )
  const [password, setPassword] = useState(() =>
    entry && !isNew ? getEntryFieldText(entry, 'Password') : ''
  )
  const [url, setUrl] = useState(() =>
    entry && !isNew ? getEntryFieldText(entry, 'URL') : ''
  )
  const [notes, setNotes] = useState(() =>
    entry && !isNew ? getEntryFieldText(entry, 'Notes') : ''
  )
  const [tags, setTags] = useState(() =>
    entry && !isNew ? entry.tags.join(', ') : ''
  )
  const [customFields, setCustomFields] = useState<CustomFieldDraft[]>(() =>
    initialCustomFields(entry, isNew)
  )

  function readDraftField(key: string): string {
    if (key === 'Title') return title
    if (key === 'UserName') return username
    if (key === 'Password') return password
    if (key === 'URL') return url
    if (key === 'Notes') return notes
    return customFields.find((f) => f.key === key)?.value ?? ''
  }

  const safeHref = openableUrl(url)

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onSave({ title, username, password, url, notes, tags, customFields })
  }

  return (
    <SheetContent className='flex w-full flex-col sm:max-w-lg'>
      <SheetHeader>
        <SheetTitle>{isNew ? 'New Entry' : title || 'Edit Entry'}</SheetTitle>
        <SheetDescription>
          Protected fields stay encrypted inside the KDBX inner stream on save.
        </SheetDescription>
      </SheetHeader>

      <ScrollArea className='flex-1 pe-3'>
        <form
          id='entry-detail-form'
          onSubmit={handleSubmit}
          className='flex flex-col gap-4 py-2'
        >
          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='entry-title'>Title</Label>
            <Input
              id='entry-title'
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='GitHub'
              required
            />
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='entry-username'>Username</Label>
            <Input
              id='entry-username'
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder='user@example.com'
            />
          </div>

          <div className='flex flex-col gap-1.5'>
            <div className='flex items-center justify-between gap-2'>
              <Label htmlFor='entry-password'>Password</Label>
              <PasswordGeneratorPopover onApply={setPassword} />
            </div>
            <PasswordInput
              id='entry-password'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder='Enter or generate password'
              className='font-mono'
            />
          </div>

          <TotpBadge
            readField={readDraftField}
            onCopy={(code) => onCopy(code, 'TOTP code')}
          />

          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='entry-url'>URL</Label>
            <div className='flex items-center gap-2'>
              <Input
                id='entry-url'
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder='https://example.com'
              />
              {safeHref && (
                <Button type='button' variant='outline' size='icon' asChild>
                  <a
                    href={safeHref}
                    target='_blank'
                    rel='noopener noreferrer'
                    aria-label='Open URL in new tab'
                  >
                    <ExternalLink />
                  </a>
                </Button>
              )}
            </div>
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='entry-tags'>Tags (comma-separated)</Label>
            <Input
              id='entry-tags'
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder='work, dev'
            />
          </div>

          <div className='flex flex-col gap-1.5'>
            <Label htmlFor='entry-notes'>Notes</Label>
            <Textarea
              id='entry-notes'
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <Separator />

          <div className='flex flex-col gap-2'>
            <div className='flex items-center justify-between'>
              <span className='text-sm font-medium'>Custom Fields</span>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() =>
                  setCustomFields((prev) => [
                    ...prev,
                    { key: '', value: '', protect: false },
                  ])
                }
              >
                <Plus data-icon='inline-start' />
                Add Field
              </Button>
            </div>
            {customFields.map((field, idx) => (
              <div
                key={idx}
                className='flex flex-col gap-2 rounded-md border p-2.5'
              >
                <div className='flex items-center gap-2'>
                  <Input
                    placeholder='Field name (e.g. otp)'
                    value={field.key}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, key: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    aria-label='Remove custom field'
                    onClick={() =>
                      setCustomFields((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className='flex items-center gap-2'>
                  <Input
                    type={field.protect ? 'password' : 'text'}
                    placeholder='Value'
                    value={field.value}
                    onChange={(e) =>
                      setCustomFields((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, value: e.target.value } : item
                        )
                      )
                    }
                  />
                  <label className='flex shrink-0 items-center gap-1.5 text-xs'>
                    <Checkbox
                      checked={field.protect}
                      onCheckedChange={(v) =>
                        setCustomFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, protect: v === true } : item
                          )
                        )
                      }
                    />
                    <span>Protected</span>
                  </label>
                </div>
              </div>
            ))}
          </div>

          {entry && !isNew && (
            <>
              <Separator />
              <div className='flex flex-col gap-2'>
                <div className='flex items-center justify-between'>
                  <span className='flex items-center gap-1.5 text-sm font-medium'>
                    <Paperclip className='size-4' />
                    Attachments ({entry.binaries.size})
                  </span>
                  <Label className='cursor-pointer text-xs text-primary underline'>
                    Attach File
                    <input
                      type='file'
                      className='sr-only'
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) void onAttachFile(entry, f)
                        e.target.value = ''
                      }}
                    />
                  </Label>
                </div>
                {Array.from(entry.binaries.entries()).map(([name]) => (
                  <div
                    key={name}
                    className='flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs'
                  >
                    <span className='truncate font-mono'>{name}</span>
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      aria-label={`Remove attachment ${name}`}
                      onClick={() => onRemoveAttachment(entry, name)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
              </div>

              {entry.history.length > 0 && (
                <>
                  <Separator />
                  <div className='flex flex-col gap-2'>
                    <span className='flex items-center gap-1.5 text-sm font-medium'>
                      <History className='size-4' />
                      History ({entry.history.length})
                    </span>
                    {entry.history.map((snap, index) => (
                      <div
                        key={index}
                        className='flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs'
                      >
                        <div className='flex flex-col'>
                          <span className='font-medium'>
                            {getEntryFieldText(snap, 'Title') || '(no title)'}
                          </span>
                          <span className='font-mono text-muted-foreground'>
                            {snap.times.lastModTime?.toLocaleString() ??
                              'Snapshot'}
                          </span>
                        </div>
                        <Badge
                          variant='outline'
                          className='cursor-pointer'
                          onClick={() => onRestoreHistory(entry, index)}
                        >
                          Restore
                        </Badge>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </form>
      </ScrollArea>

      <SheetFooter className='border-t pt-3'>
        <Button
          type='button'
          variant='outline'
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type='submit' form='entry-detail-form'>
          Save Entry
        </Button>
      </SheetFooter>
    </SheetContent>
  )
}

export function EntryDetailSheet(props: EntryDetailSheetProps) {
  const formKey = `${props.entry?.uuid.id ?? 'new'}-${props.isNew ? 'new' : 'edit'}-${props.open ? '1' : '0'}`
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && (
        <EntryDetailForm
          key={formKey}
          entry={props.entry}
          isNew={props.isNew}
          onOpenChange={props.onOpenChange}
          onSave={props.onSave}
          onCopy={props.onCopy}
          onRestoreHistory={props.onRestoreHistory}
          onAttachFile={props.onAttachFile}
          onRemoveAttachment={props.onRemoveAttachment}
        />
      )}
    </Sheet>
  )
}
