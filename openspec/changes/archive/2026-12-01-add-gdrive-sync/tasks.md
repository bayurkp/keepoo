# Tasks

## 1. Storage Abstraction & Google Drive Core (`src/core/storage/`)

- [x] 1.1 Define `StorageProvider`, `RemoteFileMetadata`, `SaveResult`, and `ConflictError` types in `src/core/storage/types.ts`.
- [x] 1.2 Implement pure Drive helper functions (URL builders, `readDriveRevision`, `classifyDriveResponse`, `driveErrorReason`, `backoffDelayMs`, `buildMultipartBody`, `sha256Hex`) and unit tests.
- [x] 1.3 Implement GIS OAuth token client, Google Picker loader, and `GoogleDriveProvider` (`open`, `create`, `save`, `getMetadata`, `reconnect`).

## 2. Vault Sync UI & Conflict Merge (`src/features/sync/`)

- [x] 2.1 Add Google Drive open/create cards to the Unlock screen and header sync status badge in Light and Dark modes.
- [x] 2.2 Implement `Save to Drive` queue with optimistic `headRevisionId` check and KeePass `mergeIn` conflict-resolution dialog.
- [x] 2.3 Add tests for Drive classification, revision checks, conflict handling, and UI sync states.
