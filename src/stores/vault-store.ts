import { type UnlockCredentialsInput } from '@/core/kdbx'
import { type Kdbx } from 'kdbxweb'
import { create } from 'zustand'

export type VaultSourceKind = 'local' | 'gdrive' | 'new'

export interface VaultSecuritySettings {
  autoLockSeconds: number
  clipboardClearSeconds: number
}

export interface OpenVaultPayload {
  db: Kdbx
  fileName: string
  sourceKind: VaultSourceKind
  sourceId?: string | null
  baseRevision?: string | null
  lastSha256?: string | null
  lastModifiedTime?: string | null
  fileSize?: number | null
  credentials: UnlockCredentialsInput
}

interface VaultState {
  db: Kdbx | null
  fileName: string
  sourceKind: VaultSourceKind | null
  sourceId: string | null
  baseRevision: string | null
  lastSha256: string | null
  lastModifiedTime: string | null
  fileSize: number | null
  isDirty: boolean
  revision: number
  selectedGroupUuid: string | null
  selectedEntryUuid: string | null
  searchQuery: string
  lastCredentials: UnlockCredentialsInput | null
  securitySettings: VaultSecuritySettings
  clipboardClearAt: number | null
  openVault: (payload: OpenVaultPayload) => void
  markDirty: () => void
  markSaved: (meta: {
    baseRevision?: string | null
    lastSha256?: string | null
    lastModifiedTime?: string | null
    fileSize?: number | null
    sourceId?: string | null
    sourceKind?: VaultSourceKind
    fileName?: string
  }) => void
  selectGroup: (groupUuid: string | null) => void
  selectEntry: (entryUuid: string | null) => void
  setSearchQuery: (query: string) => void
  updateSecuritySettings: (partial: Partial<VaultSecuritySettings>) => void
  copySecretWithAutoClear: (secret: string) => Promise<void>
  lockVault: () => void
}

const MIN_AUTO_LOCK_SECONDS = 30
const MAX_AUTO_LOCK_SECONDS = 3600
const MIN_CLIPBOARD_SECONDS = 5
const MAX_CLIPBOARD_SECONDS = 300

let clipboardTimer: ReturnType<typeof setTimeout> | null = null

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function clearClipboardTimer(): void {
  if (clipboardTimer !== null) {
    clearTimeout(clipboardTimer)
    clipboardTimer = null
  }
}

export const useVaultStore = create<VaultState>()((set, get) => ({
  db: null,
  fileName: '',
  sourceKind: null,
  sourceId: null,
  baseRevision: null,
  lastSha256: null,
  lastModifiedTime: null,
  fileSize: null,
  isDirty: false,
  revision: 0,
  selectedGroupUuid: null,
  selectedEntryUuid: null,
  searchQuery: '',
  lastCredentials: null,
  securitySettings: {
    autoLockSeconds: 900,
    clipboardClearSeconds: 20,
  },
  clipboardClearAt: null,

  openVault: (payload) => {
    const defaultGroup = payload.db.getDefaultGroup()
    set((state) => ({
      db: payload.db,
      fileName: payload.fileName,
      sourceKind: payload.sourceKind,
      sourceId: payload.sourceId ?? null,
      baseRevision: payload.baseRevision ?? null,
      lastSha256: payload.lastSha256 ?? null,
      lastModifiedTime: payload.lastModifiedTime ?? null,
      fileSize: payload.fileSize ?? null,
      isDirty: payload.sourceKind === 'new',
      revision: state.revision + 1,
      selectedGroupUuid: defaultGroup?.uuid.id ?? null,
      selectedEntryUuid: null,
      searchQuery: '',
      lastCredentials: payload.credentials,
    }))
  },

  markDirty: () => {
    set((state) => ({
      isDirty: true,
      revision: state.revision + 1,
    }))
  },

  markSaved: (meta) => {
    set((state) => ({
      isDirty: false,
      revision: state.revision + 1,
      baseRevision:
        meta.baseRevision !== undefined
          ? meta.baseRevision
          : state.baseRevision,
      lastSha256:
        meta.lastSha256 !== undefined ? meta.lastSha256 : state.lastSha256,
      lastModifiedTime:
        meta.lastModifiedTime !== undefined
          ? meta.lastModifiedTime
          : state.lastModifiedTime,
      fileSize: meta.fileSize !== undefined ? meta.fileSize : state.fileSize,
      sourceId: meta.sourceId !== undefined ? meta.sourceId : state.sourceId,
      sourceKind:
        meta.sourceKind !== undefined ? meta.sourceKind : state.sourceKind,
      fileName: meta.fileName !== undefined ? meta.fileName : state.fileName,
    }))
  },

  selectGroup: (groupUuid) => {
    set({ selectedGroupUuid: groupUuid, selectedEntryUuid: null })
  },

  selectEntry: (entryUuid) => {
    set({ selectedEntryUuid: entryUuid })
  },

  setSearchQuery: (query) => {
    set({ searchQuery: query })
  },

  updateSecuritySettings: (partial) => {
    set((state) => ({
      securitySettings: {
        autoLockSeconds:
          partial.autoLockSeconds !== undefined
            ? clamp(
                partial.autoLockSeconds,
                MIN_AUTO_LOCK_SECONDS,
                MAX_AUTO_LOCK_SECONDS
              )
            : state.securitySettings.autoLockSeconds,
        clipboardClearSeconds:
          partial.clipboardClearSeconds !== undefined
            ? clamp(
                partial.clipboardClearSeconds,
                MIN_CLIPBOARD_SECONDS,
                MAX_CLIPBOARD_SECONDS
              )
            : state.securitySettings.clipboardClearSeconds,
      },
    }))
  },

  copySecretWithAutoClear: async (secret) => {
    await navigator.clipboard.writeText(secret)
    clearClipboardTimer()
    const seconds = get().securitySettings.clipboardClearSeconds
    const clearAt = Date.now() + seconds * 1000
    set({ clipboardClearAt: clearAt })
    clipboardTimer = setTimeout(() => {
      void navigator.clipboard.writeText('').catch(() => undefined)
      set({ clipboardClearAt: null })
      clipboardTimer = null
    }, seconds * 1000)
  },

  lockVault: () => {
    clearClipboardTimer()
    set((state) => ({
      db: null,
      fileName: '',
      sourceKind: null,
      sourceId: null,
      baseRevision: null,
      lastSha256: null,
      lastModifiedTime: null,
      fileSize: null,
      isDirty: false,
      revision: state.revision + 1,
      selectedGroupUuid: null,
      selectedEntryUuid: null,
      searchQuery: '',
      lastCredentials: null,
      clipboardClearAt: null,
    }))
  },
}))
