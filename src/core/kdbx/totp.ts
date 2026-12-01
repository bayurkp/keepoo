export type FieldReader = (key: string) => string

export interface TotpConfig {
  key: CryptoKey
  digits: number
  period: number
  steam: boolean
}

interface ParsedTotpSettings {
  secret: Uint8Array<ArrayBuffer>
  hash: string
  digits: number
  period: number
  steam: boolean
}

type SecretDecoder = (text: string) => Uint8Array<ArrayBuffer> | null

const OTP_URI_PATTERN = /^otpauth:\/\/totp(?:[/?]|$)/i
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEAM_ALPHABET = '23456789BCDFGHJKMNPQRTVWXY'

const OTP_URI_HASHES: Record<string, string> = {
  SHA1: 'SHA-1',
  SHA256: 'SHA-256',
  SHA512: 'SHA-512',
}

const TIME_OTP_HASHES: Record<string, string> = {
  'HMAC-SHA-1': 'SHA-1',
  'HMAC-SHA-256': 'SHA-256',
  'HMAC-SHA-512': 'SHA-512',
}

function decodeBase32(text: string): Uint8Array<ArrayBuffer> | null {
  const clean = text.replace(/[\s=]+/g, '').toUpperCase()
  if (!/^[A-Z2-7]{2,}$/.test(clean)) return null
  const out = new Uint8Array(Math.floor((clean.length * 5) / 8))
  let bits = 0
  let value = 0
  let index = 0
  for (const ch of clean) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(ch)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out[index++] = value >> bits
      value &= (1 << bits) - 1
    }
  }
  return out
}

function decodeHex(text: string): Uint8Array<ArrayBuffer> | null {
  const clean = text.replace(/\s+/g, '')
  if (!/^(?:[\da-f]{2})+$/i.test(clean)) return null
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

function decodeBase64(text: string): Uint8Array<ArrayBuffer> | null {
  const clean = text.replace(/\s+/g, '')
  if (!/^[A-Za-z\d+/]{2,}={0,2}$/.test(clean)) return null
  try {
    const binary = atob(clean)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i)
    }
    return out
  } catch {
    return null
  }
}

const TIME_OTP_DECODERS: Record<string, SecretDecoder> = {
  'TimeOtp-Secret': (text) => new TextEncoder().encode(text),
  'TimeOtp-Secret-Hex': decodeHex,
  'TimeOtp-Secret-Base32': decodeBase32,
  'TimeOtp-Secret-Base64': decodeBase64,
}

function parseWholeNumber(text: string): number {
  return /^\d+$/.test(text) ? Number(text) : Number.NaN
}

function isValidTotpParams(
  hash: string | undefined,
  digits: number,
  period: number
): hash is string {
  return hash !== undefined && digits >= 1 && digits <= 10 && period >= 1
}

function parseOtpUri(uri: string): ParsedTotpSettings | null {
  let params: URLSearchParams
  try {
    params = new URL(uri).searchParams
  } catch {
    return null
  }
  const steam = params.get('encoder') === 'steam'
  const hash = OTP_URI_HASHES[(params.get('algorithm') ?? 'SHA1').toUpperCase()]
  const digits = steam ? 5 : parseWholeNumber(params.get('digits') ?? '6')
  const period = parseWholeNumber(params.get('period') ?? '30')
  if (!isValidTotpParams(hash, digits, period)) return null
  const secret = decodeBase32(params.get('secret') ?? '')
  return secret ? { secret, hash, digits, period, steam } : null
}

function parseTimeOtpFields(field: FieldReader): ParsedTotpSettings | null {
  const matches = Object.entries(TIME_OTP_DECODERS).filter(
    ([key]) => field(key) !== ''
  )
  if (matches.length !== 1) return null
  const [key, decode] = matches[0]!
  const hash =
    TIME_OTP_HASHES[(field('TimeOtp-Algorithm') || 'HMAC-SHA-1').toUpperCase()]
  const digits = parseWholeNumber(field('TimeOtp-Length') || '6')
  const period = parseWholeNumber(field('TimeOtp-Period') || '30')
  if (!isValidTotpParams(hash, digits, period)) return null
  const secret = decode(field(key))
  return secret ? { secret, hash, digits, period, steam: false } : null
}

export function hasTotp(field: FieldReader): boolean {
  return (
    OTP_URI_PATTERN.test(field('otp')) ||
    Object.keys(TIME_OTP_DECODERS).some((key) => field(key) !== '')
  )
}

export async function readTotp(field: FieldReader): Promise<TotpConfig | null> {
  const otpUri = field('otp')
  const settings = OTP_URI_PATTERN.test(otpUri)
    ? parseOtpUri(otpUri)
    : parseTimeOtpFields(field)
  if (!settings) return null

  const { secret, hash, digits, period, steam } = settings
  const key = await crypto.subtle
    .importKey('raw', secret, { name: 'HMAC', hash }, false, ['sign'])
    .finally(() => secret.fill(0))

  return { key, digits, period, steam }
}

export function totpStep(totp: TotpConfig, nowMs: number): number {
  return Math.floor(Math.floor(nowMs / 1000) / totp.period)
}

export function totpSecondsLeft(totp: TotpConfig, nowMs: number): number {
  return totp.period - (Math.floor(nowMs / 1000) % totp.period)
}

export async function computeTotpCode(
  totp: TotpConfig,
  nowMs: number
): Promise<string> {
  const step = totpStep(totp, nowMs)
  const counter = new Uint8Array(8)
  new DataView(counter.buffer).setBigUint64(0, BigInt(step))
  const mac = new Uint8Array(
    await crypto.subtle.sign('HMAC', totp.key, counter)
  )
  const offset = mac[mac.length - 1]! & 0xf
  let codeNum = new DataView(mac.buffer).getUint32(offset) & 0x7fffffff
  mac.fill(0)

  if (!totp.steam) {
    return String(codeNum % 10 ** totp.digits).padStart(totp.digits, '0')
  }
  let code = ''
  for (let i = 0; i < totp.digits; i += 1) {
    code += STEAM_ALPHABET.charAt(codeNum % STEAM_ALPHABET.length)
    codeNum = Math.floor(codeNum / STEAM_ALPHABET.length)
  }
  return code
}
