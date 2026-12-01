# Proposal

## Why

Users want to open and save their `.kdbx` database directly from Google Drive on a static site without installing desktop sync tools or running a backend server.

## What Changes

- Define a provider-agnostic `StorageProvider` TypeScript interface in `src/core/storage/` so Google Drive is first-class and OneDrive / local file handles can plug in later.
- Implement the Google Drive connector using Google Identity Services (`gis/client`, `drive.file` non-sensitive scope), Google Picker (`apis.google.com/js/api.js`), and Drive REST API v3.
- Implement optimistic concurrency checks (`headRevisionId`, `sha256Checksum`, `modifiedTime`, `trashed`), transient retry/backoff, silent token renewal, and KeePass conflict merge (`mergeIn`) before saving.

## Capabilities

### New Capabilities
- `gdrive-sync`: Google Drive sign-in, file picker, `.kdbx` download/create/save, optimistic revision conflict detection, and KeePass merge recovery.

### Modified Capabilities
- `vault-ui`: Adds Drive source indicator, Save to Drive action, conflict merge prompt, and silent reconnect UI.

## Impact

- Adds `src/core/storage/` (`types.ts`, `gdrive.ts`, `local.ts`).
- Requires user-supplied Google OAuth Client ID / Picker config via Vite env (`VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_APP_ID`, `VITE_GOOGLE_API_KEY`) or runtime settings.
- Security boundary: OAuth access tokens live in memory only; Drive SDKs only handle sign-in and encrypted `.kdbx` ciphertext bytes.
- Out of scope: Secondary backup Drive comparison (`add-cross-drive-backup`) and persistent Remember Me cache (`add-remember-me-cache`).
