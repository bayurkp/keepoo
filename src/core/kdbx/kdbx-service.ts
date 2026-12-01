import {
  Consts,
  Kdbx,
  KdbxCredentials,
  KdbxError,
  type KdbxEntry,
  type KdbxGroup,
  ProtectedValue,
} from 'kdbxweb'
import { initKdbxCrypto } from './argon2'

export interface UnlockCredentialsInput {
  password?: string
  keyFile?: Uint8Array | null
}

export interface CreateDatabaseInput {
  name: string
  password?: string
  keyFile?: Uint8Array | null
  version?: 3 | 4
}

export interface EntryWithGroup {
  entry: KdbxEntry
  group: KdbxGroup
}

export class KdbxUnlockError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'KdbxUnlockError'
  }
}

export async function buildCredentials(
  input: UnlockCredentialsInput
): Promise<KdbxCredentials> {
  const password =
    input.password !== undefined
      ? ProtectedValue.fromString(input.password)
      : null
  const credentials = new KdbxCredentials(password, input.keyFile ?? null)
  await credentials.ready
  return credentials
}

function credentialAttempts(
  input: UnlockCredentialsInput
): UnlockCredentialsInput[] {
  const keyFile = input.keyFile ?? null
  const password = input.password ?? ''
  if (!keyFile) return [{ password }]
  if (password.length > 0) return [{ password, keyFile }]
  return [{ keyFile }, { password: '', keyFile }]
}

export async function createDatabase(
  input: CreateDatabaseInput
): Promise<Kdbx> {
  initKdbxCrypto()
  const credentials = await buildCredentials({
    password: input.password,
    keyFile: input.keyFile,
  })
  const db = Kdbx.create(credentials, input.name.trim() || 'Kepo Vault')
  if (input.version === 3) {
    db.setVersion(3)
  }
  return db
}

export async function unlockDatabase(
  bytes: ArrayBuffer,
  input: UnlockCredentialsInput
): Promise<Kdbx> {
  initKdbxCrypto()
  const attempts = credentialAttempts(input)
  let lastError: unknown = null

  for (const attempt of attempts) {
    try {
      const credentials = await buildCredentials(attempt)
      return await Kdbx.load(bytes, credentials)
    } catch (error) {
      lastError = error
    }
  }

  if (
    lastError instanceof KdbxError &&
    lastError.code === Consts.ErrorCodes.InvalidKey
  ) {
    throw new KdbxUnlockError('Invalid master password or key file.')
  }
  throw new KdbxUnlockError(
    lastError instanceof Error
      ? lastError.message
      : 'Could not unlock KDBX database.'
  )
}

export async function saveDatabase(db: Kdbx): Promise<ArrayBuffer> {
  initKdbxCrypto()
  return await db.save()
}

export async function mergeDatabaseBytes(
  localDb: Kdbx,
  remoteBytes: ArrayBuffer,
  input: UnlockCredentialsInput
): Promise<void> {
  const remoteDb = await unlockDatabase(remoteBytes, input)
  localDb.merge(remoteDb)
}

export function getEntryFieldText(entry: KdbxEntry, key: string): string {
  const value = entry.fields.get(key)
  if (value === undefined) return ''
  return value instanceof ProtectedValue ? value.getText() : value
}

export function isEntryFieldProtected(entry: KdbxEntry, key: string): boolean {
  return entry.fields.get(key) instanceof ProtectedValue
}

export function setEntryField(
  entry: KdbxEntry,
  key: string,
  value: string,
  protect: boolean
): void {
  entry.fields.set(key, protect ? ProtectedValue.fromString(value) : value)
}

export function isGroupInRecycleBin(db: Kdbx, group: KdbxGroup): boolean {
  const binUuid = db.meta.recycleBinUuid?.id
  if (!db.meta.recycleBinEnabled || !binUuid) return false
  let cursor: KdbxGroup | undefined = group
  while (cursor) {
    if (cursor.uuid.id === binUuid) return true
    cursor = cursor.parentGroup
  }
  return false
}

export function collectAllEntries(db: Kdbx): EntryWithGroup[] {
  const results: EntryWithGroup[] = []
  const visit = (group: KdbxGroup) => {
    for (const entry of group.entries) {
      results.push({ entry, group })
    }
    for (const sub of group.groups) {
      visit(sub)
    }
  }
  for (const root of db.groups) {
    visit(root)
  }
  return results
}

export function collectSearchableEntries(db: Kdbx): EntryWithGroup[] {
  const results: EntryWithGroup[] = []
  const visit = (group: KdbxGroup, inheritedSearch: boolean) => {
    if (isGroupInRecycleBin(db, group)) return
    const searchable =
      group.enableSearching === null || group.enableSearching === undefined
        ? inheritedSearch
        : group.enableSearching
    if (searchable) {
      for (const entry of group.entries) {
        results.push({ entry, group })
      }
    }
    for (const sub of group.groups) {
      visit(sub, searchable)
    }
  }
  for (const root of db.groups) {
    visit(root, true)
  }
  return results
}

export function filterEntries(
  entries: EntryWithGroup[],
  query: string
): EntryWithGroup[] {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return entries
  return entries.filter(({ entry }) => {
    for (const [key, value] of entry.fields.entries()) {
      if (key === 'Password' || value instanceof ProtectedValue) continue
      if (value.toLowerCase().includes(trimmed)) return true
    }
    return entry.tags.some((tag) => tag.toLowerCase().includes(trimmed))
  })
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function exportVaultCsv(db: Kdbx): string {
  const lines = ['Group,Title,UserName,Password,URL,Notes,Tags']
  const walk = (group: KdbxGroup, path: string) => {
    for (const entry of group.entries) {
      const cells = [
        path,
        getEntryFieldText(entry, 'Title'),
        getEntryFieldText(entry, 'UserName'),
        getEntryFieldText(entry, 'Password'),
        getEntryFieldText(entry, 'URL'),
        getEntryFieldText(entry, 'Notes'),
        entry.tags.join(';'),
      ].map(csvCell)
      lines.push(cells.join(','))
    }
    for (const sub of group.groups) {
      walk(sub, `${path}/${sub.name ?? 'Group'}`)
    }
  }
  for (const root of db.groups) {
    walk(root, root.name ?? 'Root')
  }
  return lines.join('\r\n')
}
