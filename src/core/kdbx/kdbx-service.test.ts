import { describe, expect, it } from 'vitest'
import {
  collectSearchableEntries,
  createDatabase,
  exportVaultCsv,
  filterEntries,
  getEntryFieldText,
  mergeDatabaseBytes,
  saveDatabase,
  setEntryField,
  unlockDatabase,
} from './kdbx-service'

describe('kdbx-service (TDD)', () => {
  it('creates, saves, and unlocks a KDBX 4 database with password', async () => {
    const db = await createDatabase({
      name: 'Kepo Test Vault',
      password: 'correct-horse-battery-staple',
    })
    const rootGroup = db.getDefaultGroup()
    const entry = db.createEntry(rootGroup)
    setEntryField(entry, 'Title', 'GitHub', false)
    setEntryField(entry, 'UserName', 'bayurkp', false)
    setEntryField(entry, 'Password', 's3cret-pass!', true)

    const bytes = await saveDatabase(db)
    expect(bytes.byteLength).toBeGreaterThan(100)

    const reopened = await unlockDatabase(bytes, {
      password: 'correct-horse-battery-staple',
    })
    expect(reopened.meta.name).toBe('Kepo Test Vault')
    const reopenedEntry = reopened.getDefaultGroup().entries[0]
    expect(getEntryFieldText(reopenedEntry, 'Title')).toBe('GitHub')
    expect(getEntryFieldText(reopenedEntry, 'UserName')).toBe('bayurkp')
    expect(getEntryFieldText(reopenedEntry, 'Password')).toBe('s3cret-pass!')
  })

  it('creates, saves, and unlocks a KDBX 3.1 database', async () => {
    const db = await createDatabase({
      name: 'Legacy Vault',
      password: 'v3-password',
      version: 3,
    })
    const bytes = await saveDatabase(db)
    const reopened = await unlockDatabase(bytes, { password: 'v3-password' })
    expect(reopened.versionMajor).toBe(3)
    expect(reopened.meta.name).toBe('Legacy Vault')
  })

  it('rejects wrong password with an explicit error', async () => {
    const db = await createDatabase({
      name: 'Locked Vault',
      password: 'right-password',
    })
    const bytes = await saveDatabase(db)

    await expect(
      unlockDatabase(bytes, { password: 'wrong-password' })
    ).rejects.toThrow(/invalid|credential|key/i)
  })

  it('unlocks key-file-only database when password input is empty', async () => {
    const keyFile = new Uint8Array(64)
    crypto.getRandomValues(keyFile)

    const db = await createDatabase({
      name: 'KeyFile Vault',
      keyFile,
    })
    const bytes = await saveDatabase(db)

    const reopened = await unlockDatabase(bytes, {
      password: '',
      keyFile,
    })
    expect(reopened.meta.name).toBe('KeyFile Vault')
  })

  it('merges remote edits into local database preserving newer entries and history', async () => {
    const creds = { password: 'merge-password' }
    const baseDb = await createDatabase({ name: 'Sync Vault', ...creds })
    const entry = baseDb.createEntry(baseDb.getDefaultGroup())
    setEntryField(entry, 'Title', 'Cloud Account', false)
    setEntryField(entry, 'Password', 'v1-pass', true)
    const baseBytes = await saveDatabase(baseDb)

    const localDb = await unlockDatabase(baseBytes, creds)
    const remoteDb = await unlockDatabase(baseBytes, creds)
    const remoteNew = remoteDb.createEntry(remoteDb.getDefaultGroup())
    setEntryField(remoteNew, 'Title', 'Added Remotely', false)
    const remoteBytes = await saveDatabase(remoteDb)

    await mergeDatabaseBytes(localDb, remoteBytes, creds)
    const titles = localDb
      .getDefaultGroup()
      .entries.map((e) => getEntryFieldText(e, 'Title'))
    expect(titles).toContain('Cloud Account')
    expect(titles).toContain('Added Remotely')
  })

  it('excludes recycle bin from searchable entries and skips protected passwords in search', async () => {
    const db = await createDatabase({ name: 'Search Vault', password: 'pw' })
    db.createRecycleBin()
    const active = db.createEntry(db.getDefaultGroup())
    setEntryField(active, 'Title', 'Mail', false)
    setEntryField(active, 'Password', 'ultra-secret-token', true)

    const trashed = db.createEntry(db.getDefaultGroup())
    setEntryField(trashed, 'Title', 'Old Mail', false)
    db.remove(trashed)

    const searchable = collectSearchableEntries(db)
    expect(searchable).toHaveLength(1)
    expect(filterEntries(searchable, 'mail')).toHaveLength(1)
    expect(filterEntries(searchable, 'ultra-secret-token')).toHaveLength(0)
  })

  it('exports entries to RFC 4180 CSV', async () => {
    const db = await createDatabase({ name: 'CSV Vault', password: 'pw' })
    const entry = db.createEntry(db.getDefaultGroup())
    setEntryField(entry, 'Title', 'Bank, Inc.', false)
    setEntryField(entry, 'UserName', 'alice', false)
    setEntryField(entry, 'Password', 'p"ass', true)

    const csv = exportVaultCsv(db)
    expect(csv).toContain('Group,Title,UserName,Password,URL,Notes,Tags')
    expect(csv).toContain('"Bank, Inc.",alice,"p""ass"')
  })
})
