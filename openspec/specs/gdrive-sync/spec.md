# gdrive-sync Specification

## Purpose

Google Drive client-side connector using OAuth `drive.file` scope, Google Picker, revision/checksum verification, retry backoff, and conflict-safe saving.

## Requirements

### Requirement: Authenticate and pick KDBX files via Google Drive
The system SHALL authenticate via Google Identity Services using the `https://www.googleapis.com/auth/drive.file` scope and allow picking existing `.kdbx` files via Google Picker or creating a new `.kdbx` file in Drive.

#### Scenario: Open database from Google Drive
- **WHEN** the user signs in with Google and selects a `.kdbx` file in Google Picker
- **THEN** the connector fetches metadata (`headRevisionId`, `sha256Checksum`, `modifiedTime`, `size`, `trashed`) and downloads the encrypted bytes for decryption

### Requirement: Prevent blind overwrites on save
The system SHALL verify that the remote `headRevisionId` matches the loaded base revision before overwriting a Drive file, and SHALL offer KeePass merge when a newer remote revision exists.

#### Scenario: Detect remote modification before saving
- **WHEN** the user saves changes while Drive holds a different `headRevisionId`
- **THEN** the save aborts with a conflict status and prompts the user to download and merge the remote version via `Kdbx#mergeIn`

### Requirement: Handle expired tokens and transient errors gracefully
The system SHALL retry transient 429/5xx Drive errors with jittered exponential backoff and offer silent or explicit token reconnect on 401/auth errors without losing unsaved in-memory edits.

#### Scenario: Recover from expired hourly access token
- **WHEN** a Drive save returns 401 or an auth 403 reason
- **THEN** the UI preserves unsaved in-memory edits and prompts the user to reconnect Google before retrying the save
