import { mergeDatabaseBytes, saveDatabase } from '@/core/kdbx'
import {
  GoogleDriveClient,
  loadGoogleOAuthConfig,
  type RemoteFileMetadata,
  requestGoogleAccessToken,
  type StorageSlot,
} from '@/core/storage'
import { create } from 'zustand'
import { useVaultStore } from './vault-store'

export interface DriveSlotState {
  accessToken: string | null
  expiresAt: number | null
  selectedFile: RemoteFileMetadata | null
  authExpired: boolean
}

export interface DriveActionOutcome {
  status: 'saved' | 'conflict' | 'auth-expired' | 'error'
  message: string
}

interface DriveStoreState {
  slots: Record<StorageSlot, DriveSlotState>
  setSlotToken: (slot: StorageSlot, token: string, expiresAt: number) => void
  setSlotFile: (slot: StorageSlot, metadata: RemoteFileMetadata | null) => void
  markAuthExpired: (slot: StorageSlot) => void
  clearSlot: (slot: StorageSlot) => void
  reconnectSlot: (
    slot: StorageSlot,
    promptMode?: '' | 'consent' | 'select_account'
  ) => Promise<void>
  savePrimaryToDrive: (fetchFn?: typeof fetch) => Promise<DriveActionOutcome>
  mergePrimaryAndSave: (fetchFn?: typeof fetch) => Promise<DriveActionOutcome>
  pushPrimaryToBackupDrive: (
    fetchFn?: typeof fetch
  ) => Promise<DriveActionOutcome>
  createBackupOnDrive: (
    filename: string,
    fetchFn?: typeof fetch
  ) => Promise<DriveActionOutcome>
}

function emptySlot(): DriveSlotState {
  return {
    accessToken: null,
    expiresAt: null,
    selectedFile: null,
    authExpired: false,
  }
}

export const useDriveStore = create<DriveStoreState>()((set, get) => ({
  slots: {
    primary: emptySlot(),
    backup: emptySlot(),
  },

  setSlotToken: (slot, accessToken, expiresAt) => {
    set((state) => ({
      slots: {
        ...state.slots,
        [slot]: {
          ...state.slots[slot],
          accessToken,
          expiresAt,
          authExpired: false,
        },
      },
    }))
  },

  setSlotFile: (slot, metadata) => {
    set((state) => ({
      slots: {
        ...state.slots,
        [slot]: {
          ...state.slots[slot],
          selectedFile: metadata,
        },
      },
    }))
  },

  markAuthExpired: (slot) => {
    set((state) => ({
      slots: {
        ...state.slots,
        [slot]: {
          ...state.slots[slot],
          authExpired: true,
        },
      },
    }))
  },

  clearSlot: (slot) => {
    set((state) => ({
      slots: {
        ...state.slots,
        [slot]: emptySlot(),
      },
    }))
  },

  reconnectSlot: async (slot, promptMode = '') => {
    const config = loadGoogleOAuthConfig()
    const { accessToken, expiresAt } = await requestGoogleAccessToken(
      config,
      promptMode
    )
    get().setSlotToken(slot, accessToken, expiresAt)
  },

  savePrimaryToDrive: async (fetchFn) => {
    const vault = useVaultStore.getState()
    const slot = get().slots.primary
    if (!vault.db) {
      return { status: 'error', message: 'No unlocked vault in memory.' }
    }
    if (!slot.accessToken) {
      get().markAuthExpired('primary')
      return {
        status: 'auth-expired',
        message: 'Connect Google Drive before saving.',
      }
    }

    const client = new GoogleDriveClient({
      accessToken: slot.accessToken,
      fetchFn,
    })
    const bytes = await saveDatabase(vault.db)

    const result = vault.sourceId
      ? await client.saveFile(
          vault.sourceId,
          bytes,
          vault.baseRevision ?? undefined
        )
      : await client.createFile(vault.fileName || 'vault.kdbx', bytes)

    if (result.ok) {
      get().setSlotFile('primary', result.metadata)
      vault.markSaved({
        sourceKind: 'gdrive',
        sourceId: result.metadata.id,
        fileName: result.metadata.name,
        baseRevision: result.metadata.headRevisionId,
        lastSha256: result.metadata.sha256Checksum ?? null,
        lastModifiedTime: result.metadata.modifiedTime || null,
        fileSize: result.metadata.size,
      })
      return { status: 'saved', message: 'Saved to Google Drive.' }
    }

    if (result.reason === 'auth-expired') {
      get().markAuthExpired('primary')
      return { status: 'auth-expired', message: result.error }
    }
    if (result.reason === 'conflict') {
      return { status: 'conflict', message: result.error }
    }
    return { status: 'error', message: result.error }
  },

  mergePrimaryAndSave: async (fetchFn) => {
    const vault = useVaultStore.getState()
    const slot = get().slots.primary
    if (!vault.db || !vault.sourceId || !vault.lastCredentials) {
      return {
        status: 'error',
        message: 'Missing active Drive vault or credentials for merge.',
      }
    }
    if (!slot.accessToken) {
      get().markAuthExpired('primary')
      return { status: 'auth-expired', message: 'Google sign-in required.' }
    }

    const client = new GoogleDriveClient({
      accessToken: slot.accessToken,
      fetchFn,
    })
    const remote = await client.openFile(vault.sourceId)
    await mergeDatabaseBytes(vault.db, remote.bytes, vault.lastCredentials)
    vault.markSaved({
      baseRevision: remote.metadata.headRevisionId,
    })
    vault.markDirty()

    return await get().savePrimaryToDrive(fetchFn)
  },

  pushPrimaryToBackupDrive: async (fetchFn) => {
    const vault = useVaultStore.getState()
    const backup = get().slots.backup
    if (!vault.db) {
      return { status: 'error', message: 'Unlock a primary vault first.' }
    }
    if (!backup.accessToken || !backup.selectedFile) {
      return {
        status: 'error',
        message: 'Connect and select a backup Google Drive file first.',
      }
    }
    const client = new GoogleDriveClient({
      accessToken: backup.accessToken,
      fetchFn,
    })
    const bytes = await saveDatabase(vault.db)
    const result = await client.saveFile(
      backup.selectedFile.id,
      bytes,
      backup.selectedFile.headRevisionId
    )
    if (result.ok) {
      get().setSlotFile('backup', result.metadata)
      return { status: 'saved', message: 'Backup Drive file updated.' }
    }
    if (result.reason === 'auth-expired') {
      get().markAuthExpired('backup')
      return { status: 'auth-expired', message: result.error }
    }
    if (result.reason === 'conflict') {
      return { status: 'conflict', message: result.error }
    }
    return { status: 'error', message: result.error }
  },

  createBackupOnDrive: async (filename, fetchFn) => {
    const vault = useVaultStore.getState()
    const backup = get().slots.backup
    if (!vault.db) {
      return { status: 'error', message: 'Unlock a primary vault first.' }
    }
    if (!backup.accessToken) {
      return {
        status: 'auth-expired',
        message: 'Connect secondary Google Drive first.',
      }
    }
    const client = new GoogleDriveClient({
      accessToken: backup.accessToken,
      fetchFn,
    })
    const bytes = await saveDatabase(vault.db)
    const result = await client.createFile(filename, bytes)
    if (result.ok) {
      get().setSlotFile('backup', result.metadata)
      return {
        status: 'saved',
        message: `Created backup ${result.metadata.name} on Drive.`,
      }
    }
    return { status: 'error', message: result.error }
  },
}))
