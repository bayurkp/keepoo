# Proposal

## Why

Typing a long master password every time a static web tab reloads is tedious, so users want an optional "Remember Me" feature (e.g., 1 day or 1 week) that caches the unlock secret encrypted in browser storage with proper cryptographic wrapping and expiration.

## What Changes

- Implement `src/core/crypto/` and `src/core/cache/` using WebCrypto (`AES-256-GCM`, `PBKDF2-SHA256`, random 96-bit IV, and optional WebAuthn `prf` extension) plus `IndexedDB` persistence with strict TTL (`24h` or `7d`).
- Support two unlock-cache modes on the Unlock & Settings screens:
  1. **Quick PIN / Passkey Wrap (Recommended)**: Master secret is encrypted with AES-256-GCM using a key derived from a user-chosen Quick PIN (PBKDF2) or Passkey (WebAuthn PRF), stored in `IndexedDB` with `expiresAt`.
  2. **Device Key Auto-Unlock (Optional Opt-In)**: Master secret is encrypted with AES-256-GCM using a non-extractable WebCrypto `CryptoKey` stored in `IndexedDB` with `expiresAt` and an explicit security warning.
- Add `Lock & Forget Cached Key` controls and automatic purge on expiration or failed verification.

## Capabilities

### New Capabilities
- `remember-me-cache`: Time-bounded (`1 day` / `7 days`), AES-256-GCM encrypted `IndexedDB` master-secret caching with Quick PIN, WebAuthn PRF, or explicit non-extractable device-key unlock and instant purge.

### Modified Capabilities
- `vault-ui`: Adds Remember Me duration selector on Unlock, Quick PIN / Passkey resume prompt, and cache status/purge controls in Settings.

## Impact

- Adds `src/core/crypto/wrapping.ts` and `src/core/cache/remember-me.ts`.
- Security boundary: Plaintext master password MUST NEVER be stored in `localStorage`, `sessionStorage`, cookies, or unencrypted `IndexedDB`; expired records MUST be deleted immediately on check.
- Out of scope: Server-side session cookies or biometric native OS keychain bridges outside WebCrypto / WebAuthn.
