# Design

## Context

A static SPA has no server session store. Caching unlock secrets in `localStorage` or plain `IndexedDB` would expose master passwords directly. Wrapping the unlock secret with AES-256-GCM + explicit TTL in `IndexedDB` gives convenience for 1 day or 7 days while keeping cryptographic hygiene transparent.

## Goals / Non-Goals

**Goals:**
- Pure WebCrypto implementation (`crypto.subtle` AES-GCM, PBKDF2-SHA256 with ≥600,000 iterations for Quick PIN, random salt + 96-bit IV).
- Optional WebAuthn PRF (`extensions.prf`) support where browser/authenticator supports it, falling back cleanly to Quick PIN.
- Non-extractable `CryptoKey` (`extractable: false`) in `IndexedDB` for users who explicitly opt into zero-prompt resume.

**Non-Goals:**
- Storing plaintext master passwords or unencrypted KDBX XML in `IndexedDB`.
- Cross-browser/cloud syncing of cached master keys.

## Decisions

1. **Quick PIN PBKDF2 vs Non-extractable Device Key**:
   - Quick PIN requires a short user secret so physical access to an unlocked browser profile alone cannot decrypt the cache.
   - Non-extractable `CryptoKey` prevents raw key export (`exportKey` fails) and is strictly opt-in with clear UI disclosure.
2. **Cache Key Scope & AAD**:
   - Bind AES-GCM Additional Authenticated Data (`AAD`) to `{ vaultId, expiresAt, mode }` so ciphertext cannot be replayed across vaults or tampered to extend `expiresAt`.

## Risks / Trade-offs

- **Same-origin XSS**: Any XSS vulnerability can invoke `crypto.subtle` on an unlocked page; mitigate with strict CSP headers on static hosting, zero `dangerouslySetInnerHTML`, and safe URL validation.
- **Wrong Quick PIN brute-force**: Track failed PIN attempts in memory/IndexedDB and wipe the cached entry after 5 consecutive failures.
