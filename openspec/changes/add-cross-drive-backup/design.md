# Design

## Context

`add-gdrive-sync` introduces `StorageProvider` and `RemoteFileMetadata` (`size`, `modifiedTime`, `sha256Checksum`, `headRevisionId`). `add-cross-drive-backup` builds a second independent provider slot (`backupTarget`) and a pure comparison module so users can verify whether a backup in another Google account/Drive is up to date before syncing.

## Goals / Non-Goals

**Goals:**
- Independent in-memory OAuth session for secondary Google Drive account (`prompt: 'select_account'`) or secondary file on the same account.
- Pure metadata diff function (`compareVaultTargets`) tested independently of DOM/network.
- Optional decrypted KeePass merge (`Kdbx#mergeIn`) when primary and backup both changed independently.

**Non-Goals:**
- Background sync while tab is closed.
- Multi-way sync across >2 targets simultaneously.

## Decisions

1. **Multi-Account GIS Handling**:
   - Store `accessToken` per `StorageSlot` (`'primary' | 'backup'`) rather than a singleton module variable, so two Google accounts can stay authenticated in memory in the same session.
2. **Comparison Source of Truth**:
   - Prefer `sha256Checksum` equality first, then compare `modifiedTime` and `size` to classify `identical`, `primary-newer`, `backup-newer`, or `unknown`.

## Risks / Trade-offs

- **Different master passwords between primary and backup**: If merging (`mergeIn`) a backup that uses a different password, prompt for the backup's credentials rather than assuming identical credentials.
