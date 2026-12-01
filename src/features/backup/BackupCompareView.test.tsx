import {
  createDatabase,
  getEntryFieldText,
  saveDatabase,
  setEntryField,
  unlockDatabase,
} from '@/core/kdbx'
import { sha256Hex } from '@/core/storage'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useDriveStore } from '@/stores/drive-store'
import { useVaultStore } from '@/stores/vault-store'
import { BackupCompareView } from './BackupCompareView'

describe('BackupCompareView (TDD)', () => {
  beforeEach(() => {
    useVaultStore.getState().lockVault()
    useDriveStore.getState().clearSlot('primary')
    useDriveStore.getState().clearSlot('backup')
    vi.restoreAllMocks()
  })

  it('compares primary vault with a local backup .kdbx file and merges backup into primary', async () => {
    const seedDb = await createDatabase({ name: 'Main Vault', password: 'pw' })
    const seedBytes = await saveDatabase(seedDb)

    const primaryDb = await unlockDatabase(seedBytes, { password: 'pw' })
    const pEntry = primaryDb.createEntry(primaryDb.getDefaultGroup())
    setEntryField(pEntry, 'Title', 'Primary Only', false)

    const primaryBytes = await saveDatabase(primaryDb)
    const primarySha = await sha256Hex(primaryBytes)

    useVaultStore.getState().openVault({
      db: primaryDb,
      fileName: 'primary.kdbx',
      sourceKind: 'local',
      lastSha256: primarySha,
      fileSize: primaryBytes.byteLength,
      lastModifiedTime: '2026-12-01T10:00:00Z',
      credentials: { password: 'pw' },
    })

    const backupDb = await unlockDatabase(seedBytes, { password: 'pw' })
    const bEntry = backupDb.createEntry(backupDb.getDefaultGroup())
    setEntryField(bEntry, 'Title', 'Backup Only', false)
    const backupBytes = await saveDatabase(backupDb)
    const backupFile = new File([backupBytes], 'backup-copy.kdbx', {
      type: 'application/octet-stream',
    })

    const screen = await render(<BackupCompareView />)

    const backupInput = screen.getByLabelText(/compare with local \.kdbx/i)
    await userEvent.upload(backupInput, backupFile)

    await expect
      .element(screen.getByText('backup-copy.kdbx'))
      .toBeInTheDocument()
    await expect
      .element(screen.getByText(/primary newer|backup newer|diverged/i))
      .toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: /merge backup into primary/i })
    )

    await vi.waitFor(() => {
      const titles = primaryDb
        .getDefaultGroup()
        .entries.map((e) => getEntryFieldText(e, 'Title'))
      expect(titles).toContain('Primary Only')
      expect(titles).toContain('Backup Only')
    })
  })

  it('requires AlertDialog confirmation before pushing primary over a diverged Drive backup', async () => {
    const db = await createDatabase({ name: 'Main Vault', password: 'pw' })
    const bytes = await saveDatabase(db)
    const sha = await sha256Hex(bytes)

    useVaultStore.getState().openVault({
      db,
      fileName: 'primary.kdbx',
      sourceKind: 'local',
      lastSha256: sha,
      fileSize: bytes.byteLength,
      lastModifiedTime: '2026-12-01T12:00:00Z',
      credentials: { password: 'pw' },
    })

    useDriveStore
      .getState()
      .setSlotToken('backup', 'bak-tok', Date.now() + 60_000)
    useDriveStore.getState().setSlotFile('backup', {
      id: 'bak-id',
      name: 'drive-backup.kdbx',
      size: bytes.byteLength - 64,
      modifiedTime: '2026-12-01T09:00:00Z',
      headRevisionId: 'bak-rev-1',
      sha256Checksum: 'different-sha',
      trashed: false,
    })

    const pushSpy = vi
      .spyOn(useDriveStore.getState(), 'pushPrimaryToBackupDrive')
      .mockResolvedValueOnce({ status: 'saved', message: 'Backup updated.' })

    const screen = await render(<BackupCompareView />)
    await userEvent.click(
      screen.getByRole('button', { name: /push primary to backup/i })
    )

    await expect
      .element(screen.getByRole('alertdialog', { name: /overwrite backup/i }))
      .toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: /confirm overwrite/i })
    )

    expect(pushSpy).toHaveBeenCalledOnce()
  })
})
