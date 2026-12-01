import {
  createDatabase,
  getEntryFieldText,
  saveDatabase,
  setEntryField,
} from '@/core/kdbx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useVaultStore } from '@/stores/vault-store'
import { useDriveStore } from './drive-store'

describe('useDriveStore (TDD)', () => {
  beforeEach(() => {
    useVaultStore.getState().lockVault()
    useDriveStore.getState().clearSlot('primary')
    useDriveStore.getState().clearSlot('backup')
    vi.restoreAllMocks()
  })

  it('saves dirty vault to Google Drive when headRevisionId matches baseRevision', async () => {
    const db = await createDatabase({ name: 'Drive Vault', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'drive.kdbx',
      sourceKind: 'gdrive',
      sourceId: 'file-1',
      baseRevision: 'rev-1',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    useDriveStore
      .getState()
      .setSlotToken('primary', 'tok-1', Date.now() + 60_000)

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'drive.kdbx',
            size: '100',
            modifiedTime: '2026-12-01T10:00:00Z',
            headRevisionId: 'rev-1',
            trashed: false,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'drive.kdbx',
            size: '120',
            modifiedTime: '2026-12-01T10:05:00Z',
            headRevisionId: 'rev-2',
            sha256Checksum: 'hash-2',
            trashed: false,
          }),
          { status: 200 }
        )
      )

    const result = await useDriveStore.getState().savePrimaryToDrive(fetchMock)
    expect(result.status).toBe('saved')
    expect(useVaultStore.getState().isDirty).toBe(false)
    expect(useVaultStore.getState().baseRevision).toBe('rev-2')
  })

  it('detects conflict and merges remote KDBX before saving', async () => {
    const seedDb = await createDatabase({ name: 'Shared', password: 'pw' })
    const seedBytes = await saveDatabase(seedDb)

    const localDb = await (
      await import('@/core/kdbx')
    ).unlockDatabase(seedBytes, { password: 'pw' })
    const localEntry = localDb.createEntry(localDb.getDefaultGroup())
    setEntryField(localEntry, 'Title', 'Local Entry', false)

    const remoteDb = await (
      await import('@/core/kdbx')
    ).unlockDatabase(seedBytes, { password: 'pw' })
    const remoteEntry = remoteDb.createEntry(remoteDb.getDefaultGroup())
    setEntryField(remoteEntry, 'Title', 'Remote Entry', false)
    const remoteBytes = await saveDatabase(remoteDb)

    useVaultStore.getState().openVault({
      db: localDb,
      fileName: 'shared.kdbx',
      sourceKind: 'gdrive',
      sourceId: 'file-1',
      baseRevision: 'rev-1',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    useDriveStore
      .getState()
      .setSlotToken('primary', 'tok-1', Date.now() + 60_000)

    const conflictFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'file-1',
          name: 'shared.kdbx',
          size: String(seedBytes.byteLength),
          modifiedTime: '2026-12-01T10:05:00Z',
          headRevisionId: 'rev-remote',
          trashed: false,
        }),
        { status: 200 }
      )
    )

    const firstAttempt = await useDriveStore
      .getState()
      .savePrimaryToDrive(conflictFetch)
    expect(firstAttempt.status).toBe('conflict')
    expect(useVaultStore.getState().isDirty).toBe(true)

    const mergeFetch = vi
      .fn<typeof fetch>()
      // openFile metadata
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'shared.kdbx',
            size: String(remoteBytes.byteLength),
            modifiedTime: '2026-12-01T10:05:00Z',
            headRevisionId: 'rev-remote',
            trashed: false,
          }),
          { status: 200 }
        )
      )
      // openFile download
      .mockResolvedValueOnce(new Response(remoteBytes, { status: 200 }))
      // saveFile head check
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'shared.kdbx',
            size: String(remoteBytes.byteLength),
            modifiedTime: '2026-12-01T10:05:00Z',
            headRevisionId: 'rev-remote',
            trashed: false,
          }),
          { status: 200 }
        )
      )
      // saveFile PATCH
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'shared.kdbx',
            size: String(remoteBytes.byteLength + 16),
            modifiedTime: '2026-12-01T10:06:00Z',
            headRevisionId: 'rev-merged',
            trashed: false,
          }),
          { status: 200 }
        )
      )

    const mergeResult = await useDriveStore
      .getState()
      .mergePrimaryAndSave(mergeFetch)
    expect(mergeResult.status).toBe('saved')
    expect(useVaultStore.getState().baseRevision).toBe('rev-merged')
    const titles = localDb
      .getDefaultGroup()
      .entries.map((e) => getEntryFieldText(e, 'Title'))
    expect(titles).toContain('Local Entry')
    expect(titles).toContain('Remote Entry')
  })

  it('marks slot authExpired on 401 without losing unsaved edits', async () => {
    const db = await createDatabase({ name: 'Auth Vault', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'auth.kdbx',
      sourceKind: 'gdrive',
      sourceId: 'file-1',
      baseRevision: 'rev-1',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    useDriveStore.getState().setSlotToken('primary', 'expired', Date.now() - 10)

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))

    const result = await useDriveStore.getState().savePrimaryToDrive(fetchMock)
    expect(result.status).toBe('auth-expired')
    expect(useDriveStore.getState().slots.primary.authExpired).toBe(true)
    expect(useVaultStore.getState().isDirty).toBe(true)
  })
})
