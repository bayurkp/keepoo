import { describe, expect, it } from 'vitest'
import { generatePassword } from './password-generator'

describe('generatePassword (TDD)', () => {
  it('generates password of exact requested length from allowed charsets', () => {
    const password = generatePassword({
      length: 24,
      upper: true,
      lower: true,
      digits: true,
      symbols: false,
    })

    expect(password).toHaveLength(24)
    expect(password).toMatch(/^[A-Za-z0-9]+$/)
  })

  it('throws when no character set is enabled', () => {
    expect(() =>
      generatePassword({
        length: 16,
        upper: false,
        lower: false,
        digits: false,
        symbols: false,
      })
    ).toThrow(/character/i)
  })

  it('throws when length is zero or non-integer', () => {
    expect(() => generatePassword({ length: 0, lower: true })).toThrow()
    expect(() => generatePassword({ length: 12.5, lower: true })).toThrow()
  })
})
