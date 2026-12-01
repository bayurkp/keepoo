import { createDatabase } from '@/core/kdbx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useDriveStore } from '@/stores/drive-store'
import { useVaultStore } from '@/stores/vault-store'
import { DriveSyncActions } from './DriveSyncActions'

describe('DriveSyncActions (TDD)', () => {
  beforeEach(() => {
    useVaultStore.getState().lockVault()
    useDriveStore.getState().clearSlot('primary')
    vi.restoreAllMocks()
  })

  it('renders conflict dialog when Save to Drive hits a remote conflict', async () => {
    const db = await createDatabase({ name: 'Sync UI', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'sync.kdbx',
      sourceKind: 'gdrive',
      sourceId: 'file-1',
      baseRevision: 'rev-1',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    useDriveStore.getState().setSlotToken('primary', 'tok', Date.now() + 60_000)

    const saveSpy = vi
      .spyOn(useDriveStore.getState(), 'savePrimaryToDrive')
      .mockResolvedValueOnce({
        status: 'conflict',
        message: 'Remote Drive file was modified elsewhere.',
      })

    const screen = await render(<DriveSyncActions />)
    await userEvent.click(
      screen.getByRole('button', { name: /save to drive/i })
    )

    expect(saveSpy).toHaveBeenCalledOnce()
    await expect
      .element(
        screen.getByRole('alertdialog', { name: /drive revision conflict/i })
      )
      .toBeInTheDocument()
  })

  it('shows Reconnect Google button when token is expired', async () => {
    const db = await createDatabase({ name: 'Sync UI', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'sync.kdbx',
      sourceKind: 'gdrive',
      sourceId: 'file-1',
      baseRevision: 'rev-1',
      credentials: { password: 'pw' },
    })
    useDriveStore.getState().setSlotToken('primary', 'tok', Date.now() + 60_000)
    useDriveStore.getState().markAuthExpired('primary')

    const screen = await render(<DriveSyncActions />)
    await expect
      .element(screen.getByRole('button', { name: /reconnect google/i }))
      .toBeInTheDocument()
  })
})
