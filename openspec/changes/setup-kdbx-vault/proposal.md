# Proposal

## Why

Kepo needs a browser-native KeePass (`.kdbx`) engine and vault workspace built on the `shadcn-admin` TypeScript/React/Vite shell so users can open, inspect, edit, and save KeePass databases purely client-side before adding cloud storage connectors.

## What Changes

- Remove `shadcn-admin` demo features (`tasks`, `users`, `chats`, `apps`, template auth demos) while preserving the reusable `shadcn/ui` primitives, `AuthenticatedLayout`, `ThemeProvider` (light/dark/system), `FontProvider`, and `CommandMenu`.
- Introduce `src/core/kdbx/` with KDBX 3.1 and 4.x parsing, serialization, KeePass-compatible merge (`mergeIn`), password generator, and TOTP support (referenced from MIT-licensed `keepass-web/source-application` / `kdbxweb`, retaining upstream copyright notices in `THIRD_PARTY_NOTICES.md`).
- Build the local vault experience: Unlock/Create screen (password + optional key file), group sidebar tree (including Recycle Bin), TanStack Table entry list, entry detail/editor drawer (protected fields, custom fields, attachments, history, live TOTP), auto-clear clipboard, and idle auto-lock.

## Capabilities

### New Capabilities
- `kdbx-engine`: Client-side KDBX 3.1/4.x decryption, serialization, credential handling, KeePass-compatible merge, TOTP generation, and cryptographically random password generation.
- `vault-ui`: Interactive React + shadcn/ui vault workspace with light/dark mode parity, group navigation, search (`Cmd/Ctrl+K`), entry CRUD, clipboard auto-clear, and idle auto-lock.

### Modified Capabilities
- None.

## Impact

- Replaces demo routes under `src/routes/_authenticated/` and `src/features/`.
- Adds in-memory vault state in `src/stores/vault-store.ts` (never persisted to browser storage).
- Security boundary: Master passwords, key files, and decrypted entry fields MUST remain strictly in-memory and MUST never be written to `localStorage`, `sessionStorage`, cookies, or logs (see `PRODUCT.md` and `AGENTS.md`).
- Out of scope: Google Drive OAuth/sync (`add-gdrive-sync`), cross-Drive backup comparison (`add-cross-drive-backup`), and encrypted Remember Me caching (`add-remember-me-cache`).
