const CHARSETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?',
} as const

export interface PasswordGeneratorOptions {
  length: number
  upper?: boolean
  lower?: boolean
  digits?: boolean
  symbols?: boolean
}

export function generatePassword(options: PasswordGeneratorOptions): string {
  const charset = (['upper', 'lower', 'digits', 'symbols'] as const)
    .filter((key) => options[key])
    .map((key) => CHARSETS[key])
    .join('')

  if (!charset) {
    throw new Error('Select at least one character type.')
  }
  if (!Number.isInteger(options.length) || options.length < 1) {
    throw new Error('Length must be a positive whole number.')
  }

  // Rejection sampling avoids modulo bias toward the start of the charset.
  const limit = 256 - (256 % charset.length)
  const sample = new Uint8Array(1)
  let output = ''

  while (output.length < options.length) {
    crypto.getRandomValues(sample)
    const byte = sample[0]!
    if (byte < limit) {
      output += charset[byte % charset.length]!
    }
  }
  return output
}
