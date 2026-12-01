# remember-me-cache Specification

## Purpose

Encrypted, time-bounded ("1 day" or "7 days") browser credential caching in IndexedDB using AES-256-GCM key wrapping, strict TTL enforcement, and instant revocation.

## Requirements

### Requirement: Encrypt cached unlock secret with AES-256-GCM and bounded TTL
The system SHALL store cached master unlock secrets solely as AES-256-GCM ciphertext with a fresh random 96-bit IV and an explicit `expiresAt` timestamp (`24 hours` or `7 days`) in `IndexedDB`, scoped per database identifier.

#### Scenario: Cache master secret for 1 day or 7 days
- **WHEN** the user enables Remember Me (`1d` or `7d`) during unlock
- **THEN** the master secret is encrypted via AES-256-GCM before being written to `IndexedDB` and never written to `localStorage` or cookies

#### Scenario: Expire and purge stale cache entries automatically
- **WHEN** the user opens Kepo after `expiresAt` has passed
- **THEN** the system deletes the expired `IndexedDB` record immediately and requires full master credentials

### Requirement: Support Quick PIN / Passkey protection and explicit device-key opt-in
The system SHALL default to wrapping the cached secret with a user-supplied Quick PIN (PBKDF2-HMAC-SHA256) or WebAuthn PRF key, and SHALL present an explicit security notice if the user chooses passwordless non-extractable `CryptoKey` auto-unlock.

#### Scenario: Unlock via Quick PIN within TTL
- **WHEN** a valid Quick PIN-wrapped cache exists and has not expired
- **THEN** entering the correct Quick PIN unwraps the master secret in memory and unlocks the selected `.kdbx` database

#### Scenario: Purge cache immediately on manual forget
- **WHEN** the user clicks Forget Cached Key in Unlock or Settings
- **THEN** all `IndexedDB` cache records and wrapped `CryptoKey` handles are deleted immediately
