import { describe, expect, it } from 'vitest'
import {
  buildWrapAad,
  derivePinWrappingKey,
  generateDeviceWrappingKey,
  unwrapSecretPayload,
  wrapSecretPayload,
} from './wrapping'

describe('wrapping crypto (TDD)', () => {
  it('wraps and unwraps secret payload with Quick PIN PBKDF2-SHA256 and AAD', async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const key = await derivePinWrappingKey('246810', salt)
    const meta = {
      vaultId: 'local:work.kdbx',
      expiresAt: Date.now() + 86_400_000,
      mode: 'pin' as const,
    }

    const wrapped = await wrapSecretPayload(
      key,
      { password: 'ultra-long-master-password', keyFileBase64: 'AQID' },
      buildWrapAad(meta)
    )

    // Ensure ciphertext does not leak plaintext password
    const rawCipher = new TextDecoder().decode(wrapped.ciphertext)
    expect(rawCipher).not.toContain('ultra-long-master-password')

    const unwrapped = await unwrapSecretPayload(
      key,
      wrapped,
      buildWrapAad(meta)
    )
    expect(unwrapped).toEqual({
      password: 'ultra-long-master-password',
      keyFileBase64: 'AQID',
    })
  })

  it('rejects decryption when AAD (expiresAt or vaultId) is tampered', async () => {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const key = await derivePinWrappingKey('123456', salt)
    const meta = {
      vaultId: 'gdrive:file-1',
      expiresAt: 1_800_000_000_000,
      mode: 'pin' as const,
    }

    const wrapped = await wrapSecretPayload(
      key,
      { password: 'secret' },
      buildWrapAad(meta)
    )

    await expect(
      unwrapSecretPayload(
        key,
        wrapped,
        buildWrapAad({ ...meta, expiresAt: meta.expiresAt + 999_999 })
      )
    ).rejects.toThrow()
  })

  it('creates a non-extractable AES-256-GCM device CryptoKey', async () => {
    const deviceKey = await generateDeviceWrappingKey()
    expect(deviceKey.extractable).toBe(false)
    await expect(crypto.subtle.exportKey('raw', deviceKey)).rejects.toThrow()
  })
})
