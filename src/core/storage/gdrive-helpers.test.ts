import { describe, expect, it } from 'vitest'
import {
  backoffDelayMs,
  buildDriveCreateUrl,
  buildDriveDownloadUrl,
  buildDriveMetadataUrl,
  buildDriveUpdateUrl,
  buildMultipartBody,
  classifyDriveResponse,
  driveErrorReason,
  readDriveMetadata,
  sha256Hex,
} from './gdrive-helpers'

describe('gdrive-helpers (TDD)', () => {
  it('builds Drive REST API v3 URLs safely', () => {
    expect(buildDriveDownloadUrl('https://api.test', 'file/1')).toBe(
      'https://api.test/files/file%2F1?alt=media'
    )
    expect(buildDriveMetadataUrl('https://api.test', 'abc')).toBe(
      'https://api.test/files/abc?fields=id,name,size,modifiedTime,headRevisionId,sha256Checksum,trashed'
    )
    expect(buildDriveUpdateUrl('https://upload.test', 'abc')).toBe(
      'https://upload.test/files/abc?uploadType=media&fields=id,name,size,modifiedTime,headRevisionId,sha256Checksum,trashed'
    )
    expect(buildDriveCreateUrl('https://upload.test')).toBe(
      'https://upload.test/files?uploadType=multipart&fields=id,name,size,modifiedTime,headRevisionId,sha256Checksum,trashed'
    )
  })

  it('parses Drive metadata including size, modifiedTime, sha256Checksum, and headRevisionId', () => {
    const parsed = readDriveMetadata({
      id: 'f-1',
      name: 'vault.kdbx',
      size: '4096',
      modifiedTime: '2026-12-01T10:00:00Z',
      headRevisionId: 'rev-1',
      sha256Checksum: 'deadbeef',
      trashed: false,
    })
    expect(parsed).toEqual({
      id: 'f-1',
      name: 'vault.kdbx',
      size: 4096,
      modifiedTime: '2026-12-01T10:00:00Z',
      headRevisionId: 'rev-1',
      sha256Checksum: 'deadbeef',
      trashed: false,
    })

    expect(readDriveMetadata({ id: 'f-1' })).toBeUndefined()
  })

  it('classifies Drive responses including 403 rate limit vs auth error', () => {
    expect(classifyDriveResponse(200)).toBe('ok')
    expect(classifyDriveResponse(401)).toBe('auth-expired')
    expect(classifyDriveResponse(429)).toBe('retry')
    expect(classifyDriveResponse(503)).toBe('retry')
    expect(
      classifyDriveResponse(
        403,
        driveErrorReason({
          error: { errors: [{ reason: 'userRateLimitExceeded' }] },
        })
      )
    ).toBe('retry')
    expect(
      classifyDriveResponse(
        403,
        driveErrorReason({ error: { errors: [{ reason: 'authError' }] } })
      )
    ).toBe('auth-expired')
    expect(classifyDriveResponse(404)).toBe('fail')
  })

  it('computes jittered exponential backoff and SHA-256 hex digest', async () => {
    expect(backoffDelayMs(0, () => 1)).toBe(500)
    expect(backoffDelayMs(2, () => 0.5)).toBe(1000)

    const bytes = new TextEncoder().encode('kepo').buffer
    const digest = await sha256Hex(bytes)
    expect(digest).toMatch(/^[0-9a-f]{64}$/)
  })

  it('builds a valid multipart/related body for Drive file creation', async () => {
    const payload = new Uint8Array([1, 2, 3, 4]).buffer
    const { body, boundary } = buildMultipartBody('kepo.kdbx', payload)
    const text = await body.text()
    expect(text).toContain(`--${boundary}`)
    expect(text).toContain('"name":"kepo.kdbx"')
    expect(text).toContain('application/octet-stream')
  })
})
