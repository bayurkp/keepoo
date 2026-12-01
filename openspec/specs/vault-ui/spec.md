# vault-ui Specification

## Purpose

Interactive, responsive, accessible vault workspace built with React, TypeScript, Tailwind CSS v4, and shadcn/ui supporting both light and dark modes.

## Requirements

### Requirement: Open, create, inspect, edit, and download local KDBX files
The system SHALL allow users to open a local `.kdbx` file, create a new `.kdbx` vault, browse groups (including Recycle Bin), search entries, create/edit/trash/restore entries, and export updated `.kdbx` bytes.

#### Scenario: Edit an entry and mark vault dirty
- **WHEN** a user edits an entry title, username, password, URL, notes, tags, or custom protected fields
- **THEN** the in-memory vault updates immediately, records entry history as appropriate, and marks the vault as having unsaved changes

### Requirement: Support Light Mode and Dark Mode across all vault views
The system SHALL render every vault screen, dialog, table, and status indicator using semantic theme tokens from `DESIGN.md` so Light, Dark, and System modes remain legible and accessible.

#### Scenario: Toggle theme while vault is unlocked
- **WHEN** the user switches between Light and Dark mode via `ThemeSwitch`
- **THEN** all vault panels, masked password fields, and dialogs update cleanly without hardcoded contrast regressions

### Requirement: Auto-clear clipboard and enforce idle auto-lock
The system SHALL clear copied secrets from the clipboard after the configured timeout and lock the vault (clearing decrypted state from memory) after idle timeout or manual lock action.

#### Scenario: Manual lock clears in-memory vault
- **WHEN** the user clicks Lock Vault
- **THEN** the in-memory decrypted database is discarded and the UI returns to the Unlock screen

### Requirement: Surface Drive sync status and conflict resolution in the vault shell
The vault workspace SHALL display the active Drive file name, last synced timestamp, dirty/saved indicator, and a conflict-resolution dialog when remote revisions diverge.

#### Scenario: Prompt user on Drive revision conflict
- **WHEN** a save reports a revision conflict
- **THEN** the vault UI offers Merge Remote & Retry Save or Download Local Backup without discarding in-memory edits
