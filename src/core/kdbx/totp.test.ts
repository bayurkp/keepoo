import { describe, expect, it } from 'vitest'
import { computeTotpCode, hasTotp, readTotp, totpSecondsLeft } from './totp'

describe('totp (TDD)', () => {
  it('matches RFC 6238 SHA-1 test vector from otpauth URI', async () => {
    // RFC 6238 secret "12345678901234567890" -> Base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
    const fields = new Map<string, string>([
      [
        'otp',
        'otpauth://totp/Test:alice@example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&digits=8&period=30',
      ],
    ])
    const reader = (key: string) => fields.get(key) ?? ''

    expect(hasTotp(reader)).toBe(true)
    const totp = await readTotp(reader)
    expect(totp).not.toBeNull()

    const code = await computeTotpCode(totp!, 59_000)
    expect(code).toBe('94287082')
    expect(totpSecondsLeft(totp!, 59_000)).toBe(1)
  })

  it('reads KeePass TimeOtp-Secret-Base32 fields', async () => {
    const fields = new Map<string, string>([
      ['TimeOtp-Secret-Base32', 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'],
      ['TimeOtp-Length', '6'],
      ['TimeOtp-Period', '30'],
    ])
    const reader = (key: string) => fields.get(key) ?? ''
    expect(hasTotp(reader)).toBe(true)
    const totp = await readTotp(reader)
    expect(totp).not.toBeNull()
    expect(await computeTotpCode(totp!, 59_000)).toBe('287082')
  })

  it('generates 5-character Steam TOTP codes when encoder=steam', async () => {
    const fields = new Map<string, string>([
      [
        'otp',
        'otpauth://totp/Steam:user?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&encoder=steam',
      ],
    ])
    const totp = await readTotp((key) => fields.get(key) ?? '')
    expect(totp).not.toBeNull()
    const code = await computeTotpCode(totp!, 59_000)
    expect(code).toMatch(/^[23456789BCDFGHJKMNPQRTVWXY]{5}$/)
  })

  it('returns null for invalid secrets', async () => {
    const totp = await readTotp((k) =>
      k === 'otp' ? 'otpauth://totp/Bad?secret=INVALID!1' : ''
    )
    expect(totp).toBeNull()
  })
})
