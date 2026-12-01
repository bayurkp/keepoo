import {
  backoffDelayMs,
  buildDriveCreateUrl,
  buildDriveDownloadUrl,
  buildDriveMetadataUrl,
  buildDriveUpdateUrl,
  buildMultipartBody,
  classifyDriveResponse,
  driveErrorReason,
  MAX_DRIVE_ATTEMPTS,
  readDriveMetadata,
  sha256Hex,
} from './gdrive-helpers'
import {
  type OpenFileResult,
  type RemoteFileMetadata,
  type SaveFileResult,
  type StorageProvider,
} from './types'

const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3'

interface GoogleDriveClientOptions {
  accessToken: string
  fetchFn?: typeof fetch
  apiBase?: string
  uploadBase?: string
}

type FetchOutcome =
  | { ok: true; response: Response }
  | {
      ok: false
      reason: 'auth-expired' | 'gone' | 'unreachable' | 'fail'
      error: string
    }

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export class GoogleDriveClient implements StorageProvider {
  readonly kind = 'gdrive' as const
  private readonly accessToken: string
  private readonly fetchFn: typeof fetch
  private readonly apiBase: string
  private readonly uploadBase: string

  constructor(options: GoogleDriveClientOptions) {
    this.accessToken = options.accessToken
    this.fetchFn = options.fetchFn ?? fetch.bind(globalThis)
    this.apiBase = options.apiBase ?? DRIVE_API
    this.uploadBase = options.uploadBase ?? UPLOAD_API
  }

  private async request(
    url: string,
    init: RequestInit = {}
  ): Promise<FetchOutcome> {
    let lastStatus = 0
    for (let attempt = 0; attempt < MAX_DRIVE_ATTEMPTS; attempt += 1) {
      if (attempt > 0) await delay(backoffDelayMs(attempt - 1))
      let response: Response
      try {
        response = await this.fetchFn(url, {
          ...init,
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            ...(init.headers ?? {}),
          },
        })
      } catch {
        return { ok: false, reason: 'unreachable', error: 'Network error' }
      }

      let reason: string | undefined
      if (response.status === 403) {
        try {
          reason = driveErrorReason(await response.clone().json())
        } catch {
          reason = undefined
        }
      }

      const outcome = classifyDriveResponse(response.status, reason)
      if (outcome === 'ok') return { ok: true, response }
      lastStatus = response.status
      if (outcome !== 'retry') {
        if (lastStatus === 404) {
          return { ok: false, reason: 'gone', error: 'File not found on Drive' }
        }
        return {
          ok: false,
          reason: outcome === 'auth-expired' ? 'auth-expired' : 'fail',
          error: `HTTP ${lastStatus}`,
        }
      }
    }
    return { ok: false, reason: 'fail', error: `HTTP ${lastStatus}` }
  }

  async fetchMetadataResult(fileId: string): Promise<
    | { ok: true; metadata: RemoteFileMetadata }
    | {
        ok: false
        reason: 'auth-expired' | 'gone' | 'unreachable' | 'fail'
        error: string
      }
  > {
    const res = await this.request(buildDriveMetadataUrl(this.apiBase, fileId))
    if (!res.ok) return res
    const metadata = readDriveMetadata(await res.response.json())
    if (!metadata) {
      return { ok: false, reason: 'fail', error: 'Unexpected Drive response' }
    }
    if (metadata.trashed) {
      return {
        ok: false,
        reason: 'gone',
        error: 'File is in Google Drive Trash',
      }
    }
    return { ok: true, metadata }
  }

  async getMetadata(fileId: string): Promise<RemoteFileMetadata> {
    const res = await this.fetchMetadataResult(fileId)
    if (!res.ok) throw new Error(res.error)
    return res.metadata
  }

  async openFile(fileId: string): Promise<OpenFileResult> {
    const metadata = await this.getMetadata(fileId)
    const download = await this.request(
      buildDriveDownloadUrl(this.apiBase, fileId)
    )
    if (!download.ok) throw new Error(download.error)
    const bytes = await download.response.arrayBuffer()
    if (!metadata.sha256Checksum) {
      metadata.sha256Checksum = await sha256Hex(bytes)
    }
    if (metadata.size === 0) {
      metadata.size = bytes.byteLength
    }
    return { metadata, bytes }
  }

  async saveFile(
    fileId: string,
    bytes: ArrayBuffer,
    baseRevision?: string
  ): Promise<SaveFileResult> {
    if (!baseRevision) {
      return {
        ok: false,
        reason: 'conflict',
        error:
          'Base Drive revision is unknown; merge or refresh before saving.',
      }
    }

    const head = await this.fetchMetadataResult(fileId)
    if (!head.ok) {
      return { ok: false, reason: head.reason, error: head.error }
    }
    if (head.metadata.headRevisionId !== baseRevision) {
      return {
        ok: false,
        reason: 'conflict',
        error: 'Remote Drive file was modified elsewhere.',
        remoteMetadata: head.metadata,
      }
    }

    const upload = await this.request(
      buildDriveUpdateUrl(this.uploadBase, fileId),
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: bytes,
      }
    )
    if (!upload.ok) {
      return { ok: false, reason: upload.reason, error: upload.error }
    }

    let updated = readDriveMetadata(
      await upload.response.json().catch(() => null)
    )
    if (!updated) {
      updated = await this.getMetadata(fileId)
    }
    if (!updated.sha256Checksum) {
      updated.sha256Checksum = await sha256Hex(bytes)
    }
    if (updated.size === 0) {
      updated.size = bytes.byteLength
    }
    return { ok: true, metadata: updated }
  }

  async createFile(
    filename: string,
    bytes: ArrayBuffer
  ): Promise<SaveFileResult> {
    const { body, boundary } = buildMultipartBody(filename, bytes)
    const upload = await this.request(buildDriveCreateUrl(this.uploadBase), {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    })
    if (!upload.ok) {
      return { ok: false, reason: upload.reason, error: upload.error }
    }

    const created = readDriveMetadata(
      await upload.response.json().catch(() => null)
    )
    if (!created) {
      return {
        ok: false,
        reason: 'fail',
        error: 'Unexpected response creating Drive file',
      }
    }
    if (!created.sha256Checksum) {
      created.sha256Checksum = await sha256Hex(bytes)
    }
    if (created.size === 0) {
      created.size = bytes.byteLength
    }
    return { ok: true, metadata: created }
  }
}
