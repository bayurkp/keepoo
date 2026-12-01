export type StorageSlot = 'primary' | 'backup'

export type StorageKind = 'gdrive' | 'local'

export interface RemoteFileMetadata {
  id: string
  name: string
  size: number
  modifiedTime: string
  headRevisionId: string
  sha256Checksum?: string
  trashed: boolean
}

export interface OpenFileResult {
  metadata: RemoteFileMetadata
  bytes: ArrayBuffer
}

export type SaveFailureReason =
  | 'conflict'
  | 'auth-expired'
  | 'gone'
  | 'unreachable'
  | 'fail'

export type SaveFileResult =
  | { ok: true; metadata: RemoteFileMetadata }
  | {
      ok: false
      reason: SaveFailureReason
      error: string
      remoteMetadata?: RemoteFileMetadata
    }

export interface StorageProvider {
  readonly kind: StorageKind
  getMetadata: (fileId: string) => Promise<RemoteFileMetadata>
  openFile: (fileId: string) => Promise<OpenFileResult>
  saveFile: (
    fileId: string,
    bytes: ArrayBuffer,
    baseRevision?: string
  ) => Promise<SaveFileResult>
  createFile: (filename: string, bytes: ArrayBuffer) => Promise<SaveFileResult>
}

export interface GoogleOAuthConfig {
  clientId: string
  appId: string
  apiKey: string
}
