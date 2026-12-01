import { describe, expect, it, vi } from 'vitest'
import { sha256Hex } from './gdrive-helpers'
import { GoogleDriveClient } from './gdrive-provider'

describe('GoogleDriveClient (TDD)', () => {
  it('opens a Drive file and returns bytes alongside metadata', async () => {
    const bytes = new Uint8Array([0x03, 0xd9, 0xa2, 0x9a]).buffer
    const hash = await sha256Hex(bytes)

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'personal.kdbx',
            size: '4',
            modifiedTime: '2026-12-01T10:00:00Z',
            headRevisionId: 'rev-1',
            sha256Checksum: hash,
            trashed: false,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(bytes, { status: 200 }))

    const client = new GoogleDriveClient({
      fetchFn: fetchMock,
      accessToken: 'token-123',
    })

    const result = await client.openFile('file-1')
    expect(result.metadata.headRevisionId).toBe('rev-1')
    expect(result.metadata.size).toBe(4)
    expect(result.bytes.byteLength).toBe(4)
  })

  it('rejects save with conflict when remote headRevisionId changed', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: 'file-1',
          name: 'personal.kdbx',
          size: '4',
          modifiedTime: '2026-12-01T10:05:00Z',
          headRevisionId: 'rev-remote-newer',
          sha256Checksum: 'abcd',
          trashed: false,
        }),
        { status: 200 }
      )
    )

    const client = new GoogleDriveClient({
      fetchFn: fetchMock,
      accessToken: 'token-123',
    })

    const saveResult = await client.saveFile(
      'file-1',
      new Uint8Array([1, 2]).buffer,
      'rev-1'
    )

    expect(saveResult.ok).toBe(false)
    if (!saveResult.ok) {
      expect(saveResult.reason).toBe('conflict')
      expect(saveResult.remoteMetadata?.headRevisionId).toBe('rev-remote-newer')
    }
  })

  it('updates file in place when headRevisionId matches baseRevision', async () => {
    const nextBytes = new Uint8Array([9, 8, 7]).buffer
    const nextHash = await sha256Hex(nextBytes)

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'file-1',
            name: 'personal.kdbx',
            size: '2',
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
            name: 'personal.kdbx',
            size: '3',
            modifiedTime: '2026-12-01T10:06:00Z',
            headRevisionId: 'rev-2',
            sha256Checksum: nextHash,
            trashed: false,
          }),
          { status: 200 }
        )
      )

    const client = new GoogleDriveClient({
      fetchFn: fetchMock,
      accessToken: 'token-123',
    })

    const saveResult = await client.saveFile('file-1', nextBytes, 'rev-1')
    expect(saveResult.ok).toBe(true)
    if (saveResult.ok) {
      expect(saveResult.metadata.headRevisionId).toBe('rev-2')
      expect(saveResult.metadata.size).toBe(3)
    }
  })

  it('surfaces auth-expired on 401 responses without swallowing error', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))

    const client = new GoogleDriveClient({
      fetchFn: fetchMock,
      accessToken: 'expired-token',
    })

    const saveResult = await client.saveFile(
      'file-1',
      new Uint8Array([1]).buffer,
      'rev-1'
    )
    expect(saveResult.ok).toBe(false)
    if (!saveResult.ok) {
      expect(saveResult.reason).toBe('auth-expired')
    }
  })
})
