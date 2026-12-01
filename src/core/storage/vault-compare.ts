import { type StorageKind } from './types'

export interface VaultTargetSummary {
  label: string
  sourceKind: StorageKind | 'new'
  size: number | null
  modifiedTime: string | null
  sha256: string | null
  revision: string | null
}

export type VaultComparisonStatus =
  | 'identical'
  | 'primary-newer'
  | 'backup-newer'
  | 'diverged'
  | 'incomplete'

export interface VaultComparisonResult {
  status: VaultComparisonStatus
  sha256Match: boolean | null
  sizeDeltaBytes: number | null
  timeDeltaMs: number | null
  newerTarget: 'primary' | 'backup' | 'equal' | 'unknown'
}

function parseIsoMs(iso: string | null): number | null {
  if (!iso) return null
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

export function compareVaultTargets(
  primary: VaultTargetSummary | null,
  backup: VaultTargetSummary | null
): VaultComparisonResult {
  if (!primary || !backup) {
    return {
      status: 'incomplete',
      sha256Match: null,
      sizeDeltaBytes: null,
      timeDeltaMs: null,
      newerTarget: 'unknown',
    }
  }

  const sizeDeltaBytes =
    primary.size !== null && backup.size !== null
      ? primary.size - backup.size
      : null

  const primaryMs = parseIsoMs(primary.modifiedTime)
  const backupMs = parseIsoMs(backup.modifiedTime)
  const timeDeltaMs =
    primaryMs !== null && backupMs !== null ? primaryMs - backupMs : null

  const newerTarget: VaultComparisonResult['newerTarget'] =
    timeDeltaMs === null
      ? 'unknown'
      : timeDeltaMs > 0
        ? 'primary'
        : timeDeltaMs < 0
          ? 'backup'
          : 'equal'

  const sha256Match =
    primary.sha256 && backup.sha256 ? primary.sha256 === backup.sha256 : null

  if (sha256Match === true) {
    return {
      status: 'identical',
      sha256Match: true,
      sizeDeltaBytes: sizeDeltaBytes ?? 0,
      timeDeltaMs,
      newerTarget,
    }
  }

  if (newerTarget === 'primary') {
    return {
      status: 'primary-newer',
      sha256Match,
      sizeDeltaBytes,
      timeDeltaMs,
      newerTarget,
    }
  }

  if (newerTarget === 'backup') {
    return {
      status: 'backup-newer',
      sha256Match,
      sizeDeltaBytes,
      timeDeltaMs,
      newerTarget,
    }
  }

  return {
    status: 'diverged',
    sha256Match,
    sizeDeltaBytes,
    timeDeltaMs,
    newerTarget,
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function truncateHash(hash: string | null): string {
  if (!hash) return '—'
  if (hash.length <= 16) return hash
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`
}
