import { describe, expect, it } from 'vitest'
import { openableUrl } from './url-safety'

describe('openableUrl (TDD)', () => {
  it('allows https and http URLs', () => {
    expect(openableUrl('https://github.com/bayurkp')).toBe(
      'https://github.com/bayurkp'
    )
    expect(openableUrl('http://localhost:5173/vault')).toBe(
      'http://localhost:5173/vault'
    )
  })

  it('prefixes bare domains with https://', () => {
    expect(openableUrl('accounts.google.com')).toBe(
      'https://accounts.google.com/'
    )
  })

  it('blocks dangerous or non-http schemes', () => {
    expect(openableUrl('javascript:alert(1)')).toBeNull()
    expect(openableUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(openableUrl('file:///etc/passwd')).toBeNull()
    expect(openableUrl('   ')).toBeNull()
  })
})
