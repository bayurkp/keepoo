import { type GoogleOAuthConfig, type RemoteFileMetadata } from './types'

const METADATA_FIELDS =
  'id,name,size,modifiedTime,headRevisionId,sha256Checksum,trashed'

export const MAX_DRIVE_ATTEMPTS = 3
const BASE_RETRY_DELAY_MS = 500
const MAX_RETRY_DELAY_MS = 8000
const RETRYABLE_403_REASONS = ['rateLimitExceeded', 'userRateLimitExceeded']
const AUTH_403_REASONS = ['authError', 'invalidCredentials']
const OAUTH_CONFIG_STORAGE_KEY = 'kepo_google_oauth_config'

export type DriveResponseOutcome = 'ok' | 'auth-expired' | 'retry' | 'fail'

export function buildDriveDownloadUrl(apiBase: string, id: string): string {
  return `${apiBase}/files/${encodeURIComponent(id)}?alt=media`
}

export function buildDriveMetadataUrl(apiBase: string, id: string): string {
  return `${apiBase}/files/${encodeURIComponent(id)}?fields=${METADATA_FIELDS}`
}

export function buildDriveUpdateUrl(uploadBase: string, id: string): string {
  return `${uploadBase}/files/${encodeURIComponent(id)}?uploadType=media&fields=${METADATA_FIELDS}`
}

export function buildDriveCreateUrl(uploadBase: string): string {
  return `${uploadBase}/files?uploadType=multipart&fields=${METADATA_FIELDS}`
}

export function readDriveMetadata(
  body: unknown
): RemoteFileMetadata | undefined {
  if (!body || typeof body !== 'object') return undefined
  const fields = body as Record<string, unknown>
  const id = fields.id
  const headRevisionId = fields.headRevisionId
  if (
    typeof id !== 'string' ||
    id === '' ||
    typeof headRevisionId !== 'string' ||
    headRevisionId === ''
  ) {
    return undefined
  }
  const sizeNum =
    typeof fields.size === 'number'
      ? fields.size
      : typeof fields.size === 'string'
        ? Number(fields.size)
        : 0

  return {
    id,
    name: typeof fields.name === 'string' ? fields.name : 'vault.kdbx',
    size: Number.isFinite(sizeNum) ? sizeNum : 0,
    modifiedTime:
      typeof fields.modifiedTime === 'string' ? fields.modifiedTime : '',
    headRevisionId,
    sha256Checksum:
      typeof fields.sha256Checksum === 'string'
        ? fields.sha256Checksum
        : undefined,
    trashed: fields.trashed === true,
  }
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function buildMultipartBody(
  filename: string,
  bytes: ArrayBuffer
): { body: Blob; boundary: string } {
  const boundary = crypto.randomUUID()
  const metadata = JSON.stringify({ name: filename })
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
    bytes,
    `\r\n--${boundary}--`,
  ])
  return { body, boundary }
}

export function driveErrorReason(body: unknown): string | undefined {
  const reason = (
    body as { error?: { errors?: { reason?: unknown }[] } } | null
  )?.error?.errors?.[0]?.reason
  return typeof reason === 'string' ? reason : undefined
}

export function classifyDriveResponse(
  status: number,
  reason?: string
): DriveResponseOutcome {
  if (status >= 200 && status < 300) return 'ok'
  if (status === 401) return 'auth-expired'
  if (status === 429 || status >= 500) return 'retry'
  if (status === 403 && reason !== undefined) {
    if (AUTH_403_REASONS.includes(reason)) return 'auth-expired'
    if (RETRYABLE_403_REASONS.includes(reason)) return 'retry'
  }
  return 'fail'
}

export function backoffDelayMs(
  retry: number,
  random: () => number = Math.random
): number {
  return Math.round(
    random() * Math.min(BASE_RETRY_DELAY_MS * 2 ** retry, MAX_RETRY_DELAY_MS)
  )
}

export function loadGoogleOAuthConfig(): GoogleOAuthConfig {
  const envConfig: GoogleOAuthConfig = {
    clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
    appId: import.meta.env.VITE_GOOGLE_APP_ID ?? '',
    apiKey: import.meta.env.VITE_GOOGLE_API_KEY ?? '',
  }
  if (typeof localStorage === 'undefined') return envConfig
  try {
    const raw = localStorage.getItem(OAUTH_CONFIG_STORAGE_KEY)
    if (!raw) return envConfig
    const saved = JSON.parse(raw) as Partial<GoogleOAuthConfig>
    return {
      clientId: saved.clientId?.trim() || envConfig.clientId,
      appId: saved.appId?.trim() || envConfig.appId,
      apiKey: saved.apiKey?.trim() || envConfig.apiKey,
    }
  } catch {
    return envConfig
  }
}

export function saveGoogleOAuthConfig(config: GoogleOAuthConfig): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(
    OAUTH_CONFIG_STORAGE_KEY,
    JSON.stringify({
      clientId: config.clientId.trim(),
      appId: config.appId.trim(),
      apiKey: config.apiKey.trim(),
    })
  )
}
