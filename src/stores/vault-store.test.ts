import { createDatabase } from '@/core/kdbx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useVaultStore } from './vault-store'

describe('useVaultStore (TDD)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    useVaultStore.getState().lockVault()
    vi.restoreAllMocks()
  })

  it('opens a vault in memory without persisting anything to localStorage or sessionStorage', async () => {
    const db = await createDatabase({ name: 'Memory Vault', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'memory.kdbx',
      sourceKind: 'local',
      credentials: { password: 'pw' },
    })

    const state = useVaultStore.getState()
    expect(state.db).toBe(db)
    expect(state.fileName).toBe('memory.kdbx')
    expect(state.selectedGroupUuid).toBe(db.getDefaultGroup().uuid.id)
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('clears all decrypted vault state and credentials on lockVault', async () => {
    const db = await createDatabase({ name: 'Clear Vault', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'clear.kdbx',
      sourceKind: 'local',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    useVaultStore.getState().lockVault()

    const state = useVaultStore.getState()
    expect(state.db).toBeNull()
    expect(state.lastCredentials).toBeNull()
    expect(state.isDirty).toBe(false)
    expect(state.selectedEntryUuid).toBeNull()
    expect(state.selectedGroupUuid).toBeNull()
  })

  it('tracks dirty state and resets on markSaved', async () => {
    const db = await createDatabase({ name: 'Dirty Vault', password: 'pw' })
    useVaultStore.getState().openVault({
      db,
      fileName: 'dirty.kdbx',
      sourceKind: 'local',
      credentials: { password: 'pw' },
    })
    useVaultStore.getState().markDirty()
    expect(useVaultStore.getState().isDirty).toBe(true)

    useVaultStore.getState().markSaved({
      baseRevision: 'rev-2',
      lastSha256: 'abc123',
    })
    expect(useVaultStore.getState().isDirty).toBe(false)
    expect(useVaultStore.getState().baseRevision).toBe('rev-2')
    expect(useVaultStore.getState().lastSha256).toBe('abc123')
  })

  it('validates security timeout bounds', () => {
    useVaultStore.getState().updateSecuritySettings({
      autoLockSeconds: 10, // clamped to >= 30
      clipboardClearSeconds: 1, // clamped to >= 5
    })
    const { securitySettings } = useVaultStore.getState()
    expect(securitySettings.autoLockSeconds).toBeGreaterThanOrEqual(30)
    expect(securitySettings.clipboardClearSeconds).toBeGreaterThanOrEqual(5)
  })
})
