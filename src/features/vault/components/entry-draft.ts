import { setEntryField } from '@/core/kdbx'
import { type KdbxEntry, ProtectedValue } from 'kdbxweb'

export interface CustomFieldDraft {
  key: string
  value: string
  protect: boolean
}

export interface EntryDraft {
  title: string
  username: string
  password: string
  url: string
  notes: string
  tags: string
  customFields: CustomFieldDraft[]
}

export const STANDARD_ENTRY_KEYS = new Set([
  'Title',
  'UserName',
  'Password',
  'URL',
  'Notes',
])

export function applyEntryDraft(
  entry: KdbxEntry,
  draft: EntryDraft,
  isNew: boolean
): void {
  if (!isNew) {
    entry.pushHistory()
  }
  entry.fields.clear()
  setEntryField(entry, 'Title', draft.title, false)
  setEntryField(entry, 'UserName', draft.username, false)
  setEntryField(entry, 'Password', draft.password, true)
  setEntryField(entry, 'URL', draft.url, false)
  setEntryField(entry, 'Notes', draft.notes, false)

  for (const field of draft.customFields) {
    const key = field.key.trim()
    if (!key || STANDARD_ENTRY_KEYS.has(key)) continue
    entry.fields.set(
      key,
      field.protect ? ProtectedValue.fromString(field.value) : field.value
    )
  }

  entry.tags = draft.tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  entry.times.update()
}
