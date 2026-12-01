# kdbx-engine Specification

## Purpose

Client-side KDBX 3.1 and 4.x cryptographic parsing, serialization, credential verification, KeePass-compatible merge, TOTP code generation, and password generation running purely in browser TypeScript/WebCrypto.

## Requirements

### Requirement: Decrypt and serialize KDBX 3.1 and 4.x databases
The system SHALL decrypt KDBX 3.1 and 4.x byte streams using a master password, an optional key file, or both, and serialize modified databases back into valid KDBX bytes in the browser without network calls.

#### Scenario: Unlock valid KDBX 4.x database with password
- **WHEN** a user supplies valid KDBX 4.x bytes and the matching master password
- **THEN** the engine decrypts the database tree and exposes groups, entries, attachments, and metadata in memory

#### Scenario: Reject invalid credentials cleanly
- **WHEN** a user supplies an incorrect master password or mismatched key file
- **THEN** decryption fails with an explicit credential error and leaves no partial plaintext state

#### Scenario: Key file with empty password attempts key-file-only first
- **WHEN** a key file is attached and the password input is empty
- **THEN** the engine attempts key-file-only credentials before trying empty-password + key-file, matching KeePassXC behavior

### Requirement: Generate cryptographically random passwords and live TOTP codes
The system SHALL generate passwords using `crypto.getRandomValues` with rejection sampling (no modulo bias) and compute RFC 6238 / Steam TOTP codes from `otp` (`otpauth://totp`) or `TimeOtp-*` entry fields.

#### Scenario: Compute TOTP code for entry
- **WHEN** an entry defines a valid `otpauth://totp` URI or `TimeOtp-Secret-*` field
- **THEN** the engine computes the current step code and remaining seconds using WebCrypto HMAC

### Requirement: Enforce safe external URL opening
The system SHALL allow opening entry URLs only when the normalized scheme is `http:` or `https:`.

#### Scenario: Block unsafe URI schemes
- **WHEN** an entry URL uses `javascript:` or `data:`
- **THEN** the URL helper rejects it as non-openable
