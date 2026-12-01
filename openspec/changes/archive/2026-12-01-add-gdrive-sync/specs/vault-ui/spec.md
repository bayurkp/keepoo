# Spec Delta

## ADDED Requirements

### Requirement: Surface Drive sync status and conflict resolution in the vault shell
The vault workspace SHALL display the active Drive file name, last synced timestamp, dirty/saved indicator, and a conflict-resolution dialog when remote revisions diverge.

#### Scenario: Prompt user on Drive revision conflict
- **WHEN** a save reports a revision conflict
- **THEN** the vault UI offers Merge Remote & Retry Save or Download Local Backup without discarding in-memory edits
