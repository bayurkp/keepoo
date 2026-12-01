# Proposal

## Why

Users often keep a primary `.kdbx` vault in one Google Drive (or account) and a backup copy in another Drive or storage target, and need a safe way to compare file size, modification timestamps, and checksums before backing up or merging.

## What Changes

- Support connecting a secondary `StorageProvider` slot (e.g., second Google account via GIS account selection, second Drive file, or local `.kdbx` file) alongside the active primary vault.
- Build a Backup & Compare dashboard (`/sync`) displaying side-by-side metadata diffs: file size (bytes & delta), `modifiedTime`, `sha256Checksum`, `headRevisionId`, and status (`Identical`, `Primary Newer`, `Backup Newer`, `Diverged`).
- Support safe actions: **Push Backup** (with overwrite confirmation when backup differs), **Pull & Merge** (`Kdbx#mergeIn` using shared credentials), or **Create New Backup File** on the secondary Drive.

## Capabilities

### New Capabilities
- `drive-backup`: Secondary Drive/storage slot, metadata & checksum diff engine, and confirmed backup push or KeePass merge workflow.

### Modified Capabilities
- None.

## Impact

- Extends `src/core/storage/` to manage independent primary and backup session tokens/file handles in memory.
- Adds `/sync` route UI under `src/features/backup/`.
- Security boundary: Backup operations transfer only encrypted `.kdbx` ciphertext unless the user explicitly invokes in-memory KeePass merge.
- Out of scope: Automated background cron sync when the browser tab is closed (impossible in pure static SPA).
