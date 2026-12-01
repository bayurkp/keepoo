# Tasks

## 1. WebCrypto Wrapping & IndexedDB Store (`src/core/crypto/`, `src/core/cache/`)

- [x] 1.1 Implement `src/core/crypto/wrapping.ts` (AES-256-GCM wrap/unwrap with AAD `{ vaultId, expiresAt, mode }`, PBKDF2-SHA256 key derivation, non-extractable `CryptoKey` generator, and WebAuthn PRF helper).
- [x] 1.2 Implement `src/core/cache/remember-me.ts` (`IndexedDB` store with `24h` / `7d` TTL enforcement, automatic purge on expiry, and 5-attempt lockout wipe for Quick PIN).
- [x] 1.3 Add unit tests for wrap/unwrap round-trip, AAD tampering rejection, TTL expiry purge, and wrong-PIN lockout wipe.

## 2. Unlock & Settings Integration (`src/features/unlock/`, `src/features/settings/`)

- [x] 2.1 Add Remember Me duration (`Off` / `1 day` / `7 days`) and protection mode (`Quick PIN` / `Passkey` / `Device Key (Auto)`) controls to Unlock and Settings UI in Light and Dark modes.
- [x] 2.2 Add Resume Session + Forget Cached Key banner/dialog and browser tests verifying lock & purge behavior.
