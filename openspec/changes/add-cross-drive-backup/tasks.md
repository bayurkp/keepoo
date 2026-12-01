# Tasks

## 1. Comparison Engine & Multi-Slot Storage

- [ ] 1.1 Refactor Drive token state into slot-scoped instances (`primary` and `backup`) supporting separate Google account selection (`select_account`).
- [ ] 1.2 Implement pure `compareVaultTargets(primary, backup)` metadata comparator (`size`, `sizeDelta`, `modifiedTime`, `sha256Match`, `status`) with unit tests.

## 2. Backup & Compare UI (`/sync`)

- [ ] 2.1 Build side-by-side Primary vs Backup comparison cards in Light and Dark modes (showing size, `modifiedTime`, truncated SHA-256, and status badge).
- [ ] 2.2 Implement `Push Backup` (with `AlertDialog` confirmation), `Create Backup in Secondary Drive`, and `Merge Backup into Primary` (`mergeIn`) flows.
- [ ] 2.3 Add unit & browser tests covering comparison statuses, overwrite confirmation, and merge flow.
