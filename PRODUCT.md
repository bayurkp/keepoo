# PRODUCT.md — Kepo (`keepoo`)

## Vision

Kepo is a static, zero-backend KeePass (`.kdbx`) web vault designed to run safely on **any** static hosting (GitHub Pages at `/<repo>/`, user forks, Cloudflare Pages, Netlify, or custom domains at `/`) while staying practical for daily use across devices:

1. **Open & edit `.kdbx` vaults entirely in the browser** (KDBX 3.1 and 4.x, AES/ChaCha20, Argon2d/Argon2id/AES-KDF, key files, protected fields, attachments, history, and TOTP).
2. **Cloud-first without lock-in**, starting with **Google Drive** (`drive.file` + Google Picker), behind an extensible `StorageProvider` abstraction ready for OneDrive and local File System Access API later.
3. **Cross-Drive backup & comparison**: connect a secondary Google Drive account or backup file, compare metadata (`size`, `modifiedTime`, `sha256Checksum`, `headRevisionId`) and KDBX stats, and back up or KeePass-merge (`mergeIn`) safely without blind overwrites.
4. **Encrypted short-lived "Remember Me" unlock cache**: optionally cache the derived/master unlock secret in `IndexedDB` encrypted with AES-256-GCM for a bounded TTL (`24h` or `7d`), protected by Quick PIN / Passkey (WebAuthn PRF) or an explicit opt-in non-extractable WebCrypto device key, with one-click lock & purge.

## Non-Goals & Anti-Goals

- **No backend server**: Kepo MUST never send master passwords, key files, decrypted entries, or raw `.kdbx` bytes to any Kepo-owned server.
- **No silent overwrites**: Saving to Drive MUST verify the remote `headRevisionId` matches the loaded base version; mismatches trigger a KeePass-compatible merge flow rather than clobbering remote edits.
- **No broad OAuth scopes by default**: Use Google Drive `drive.file` so only user-selected/created files are accessible and no Google CASA security audit is required for public static deployment.
- **No unattributed code**: Upstream templates and open-source references are credited cleanly in `LICENSE` and `README.md`.

## Security Boundaries

- **Plaintext isolation**: Decrypted vault XML/entries, master passwords, and raw secrets live strictly in in-memory React/Zustand state during an unlocked session and are cleared on lock, tab close, or idle timeout.
- **Clipboard & curtain hygiene**: Copied passwords auto-clear after a configurable timeout; idle tabs engage a lock screen / privacy curtain.
- **Remember-Me honesty**: Because a static SPA has no server-side secret store, the "Remember Me" feature MUST explain its threat model clearly in the UI:
  - *Recommended*: Master secret wrapped with AES-256-GCM using a user-chosen **Quick PIN** (PBKDF2/Argon2) or **Passkey (WebAuthn PRF)** + `IndexedDB` TTL (`1 day` / `7 days`).
  - *Optional convenience*: Non-extractable `CryptoKey` in `IndexedDB` + TTL (`1 day` / `7 days`) with an explicit warning that anyone with access to the unlocked browser profile can reopen the vault until expiry or manual purge.

## Phased Roadmap (OpenSpec Changes)

1. **`setup-kdbx-vault`** — Clean out `shadcn-admin` demo routes (`tasks`, `users`, `chats`, `apps`), integrate browser KDBX 3.1/4.x engine, and build the local vault explorer (open/create/save `.kdbx`, group tree, entry table + inspector, password generator, TOTP, clipboard auto-clear, auto-lock).
2. **`add-gdrive-sync`** — Implement `StorageProvider` contract and Google Drive connector (GIS `drive.file` OAuth, Google Picker, optimistic `headRevisionId` check, SHA-256 verification, retry/backoff, silent reconnect, conflict merge).
3. **`add-cross-drive-backup`** — Support a secondary backup target (second Google account or second Drive file/local export), side-by-side comparison of `size`, `modifiedTime`, `sha256Checksum`, and KDBX entry delta, plus one-click backup and KeePass merge.
4. **`add-remember-me-cache`** — Implement encrypted `IndexedDB` credential cache with `24h` / `7d` TTL, Quick PIN / Passkey (WebAuthn PRF) and explicit opt-in device-key modes, plus instant Lock & Purge controls.
