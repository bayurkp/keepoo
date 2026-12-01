# Design

## Context

`PRODUCT.md` targets a static SPA on GitHub Pages with Google Drive as the primary cloud backend. Following `keepass-web/source-application` (`pages/cloud-google-drive/`), `drive.file` + Google Picker avoids sensitive-scope Google CASA verification while still providing full read/write/revision control for user-picked files.

## Goals / Non-Goals

**Goals:**
- Define `StorageProvider` in `src/core/storage/types.ts` (metadata, download, create, update with `baseRevision`).
- Implement `GoogleDriveProvider` in `src/core/storage/gdrive.ts` with pure, unit-testable URL/classification/backoff helpers.
- Support saving unsaved edits after silent or gesture-driven reconnect.

**Non-Goals:**
- Full-drive folder browsing (`drive` / `drive.readonly` scopes).
- OneDrive / Dropbox adapters (deferred; interface supports them).

## Decisions

1. **`drive.file` + Google Picker**:
   - Chosen over `drive` scope so personal static deployments don't require Google app verification.
2. **Fork-friendly OAuth Configuration**:
   - Read Google `clientId`, `appId`, and `apiKey` from `VITE_GOOGLE_*` env vars with an optional runtime override in Settings UI (stored in `localStorage` since these are public OAuth client identifiers, never secrets), allowing forks and self-hosted static builds to configure their own Authorized JavaScript origin without code edits.
3. **Metadata fields requested**:
   - `id,name,size,modifiedTime,headRevisionId,sha256Checksum,trashed` — supports both revision locking and Phase 3 backup comparison.

## Risks / Trade-offs

- **Google token expiration (~1h)**: GIS implicit tokens expire without refresh tokens; handled via silent `prompt: ''` renewal or user-triggered reconnect preserving unsaved vault edits in memory.
- **Pop-up blockers**: GIS popup requires direct user click; background checks use silent renewal and surface a clickable Reconnect banner on failure.
