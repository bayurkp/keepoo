import { describe, expect, it } from 'vitest'
import { compareVaultTargets } from './vault-compare'

describe('compareVaultTargets (TDD)', () => {
  it('reports identical when sha256 checksums match', () => {
    const result = compareVaultTargets(
      {
        label: 'primary.kdbx',
        sourceKind: 'gdrive',
        size: 2048,
        modifiedTime: '2026-12-01T10:00:00Z',
        sha256: 'abc123',
        revision: 'rev-1',
      },
      {
        label: 'backup.kdbx',
        sourceKind: 'gdrive',
        size: 2048,
        modifiedTime: '2026-12-01T09:00:00Z',
        sha256: 'abc123',
        revision: 'rev-9',
      }
    )

    expect(result.status).toBe('identical')
    expect(result.sha256Match).toBe(true)
    expect(result.sizeDeltaBytes).toBe(0)
  })

  it('reports primary-newer and computes sizeDeltaBytes when primary modifiedTime is later', () => {
    const result = compareVaultTargets(
      {
        label: 'primary.kdbx',
        sourceKind: 'gdrive',
        size: 2500,
        modifiedTime: '2026-12-01T12:00:00Z',
        sha256: 'hash-a',
        revision: 'rev-2',
      },
      {
        label: 'backup.kdbx',
        sourceKind: 'local',
        size: 2000,
        modifiedTime: '2026-12-01T10:00:00Z',
        sha256: 'hash-b',
        revision: null,
      }
    )

    expect(result.status).toBe('primary-newer')
    expect(result.sha256Match).toBe(false)
    expect(result.sizeDeltaBytes).toBe(500)
    expect(result.newerTarget).toBe('primary')
  })

  it('reports backup-newer when backup modifiedTime is later', () => {
    const result = compareVaultTargets(
      {
        label: 'primary.kdbx',
        sourceKind: 'local',
        size: 1900,
        modifiedTime: '2026-12-01T08:00:00Z',
        sha256: 'hash-a',
        revision: null,
      },
      {
        label: 'backup.kdbx',
        sourceKind: 'gdrive',
        size: 2100,
        modifiedTime: '2026-12-01T11:00:00Z',
        sha256: 'hash-b',
        revision: 'rev-5',
      }
    )

    expect(result.status).toBe('backup-newer')
    expect(result.sizeDeltaBytes).toBe(-200)
    expect(result.newerTarget).toBe('backup')
  })

  it('reports diverged when checksums differ and timestamps are missing or equal', () => {
    const result = compareVaultTargets(
      {
        label: 'primary.kdbx',
        sourceKind: 'new',
        size: 1500,
        modifiedTime: null,
        sha256: 'hash-a',
        revision: null,
      },
      {
        label: 'backup.kdbx',
        sourceKind: 'local',
        size: 1600,
        modifiedTime: null,
        sha256: 'hash-b',
        revision: null,
      }
    )

    expect(result.status).toBe('diverged')
    expect(result.sha256Match).toBe(false)
  })
})
