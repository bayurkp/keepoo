# drive-backup Specification

## Purpose

Cross-Drive backup comparison and synchronization allowing users to compare primary and secondary `.kdbx` files by size, modification time, and SHA-256 checksum, and safely back up or merge them.

## Requirements

### Requirement: Compare primary and backup vault metadata
The system SHALL compute and display a structured comparison between the active primary `.kdbx` and a selected secondary backup `.kdbx` showing byte size, size delta, `modifiedTime`, `sha256Checksum` equality, and `headRevisionId`.

#### Scenario: Detect identical primary and backup files
- **WHEN** both primary and backup targets return the same `sha256Checksum`
- **THEN** the comparison status reports `Identical` and disables redundant overwrite prompts

#### Scenario: Detect diverged sizes or timestamps
- **WHEN** primary and backup `sha256Checksum` values differ
- **THEN** the dashboard highlights differences in byte size and `modifiedTime` and labels which copy was modified more recently

### Requirement: Require confirmation before overwriting a non-matching backup
The system SHALL require explicit user confirmation before overwriting a backup file whose `sha256Checksum` differs from the last known backup state, and SHALL offer KeePass merge (`Kdbx#mergeIn`) as an alternative.

#### Scenario: Push backup with confirmation
- **WHEN** the user chooses Push Primary to Backup on a diverged target and confirms in the dialog
- **THEN** the system uploads the serialized primary `.kdbx` bytes to the backup target using its `headRevisionId` as base and refreshes the comparison state
