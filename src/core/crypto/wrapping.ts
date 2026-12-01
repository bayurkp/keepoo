export type RememberProtectionMode = 'pin' | 'passkey' | 'device-key'

export interface SecretPayload {
  password?: string
  keyFileBase64?: string
}

export interface WrapAadMetadata {
  vaultId: string
  expiresAt: number
  mode: RememberProtectionMode
}

export interface WrappedSecret {
  iv: Uint8Array<ArrayBuffer>
  ciphertext: ArrayBuffer
}

const PBKDF2_ITERATIONS = 600_000

export function buildWrapAad(meta: WrapAadMetadata): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(
    JSON.stringify({
      vaultId: meta.vaultId,
      expiresAt: meta.expiresAt,
      mode: meta.mode,
    })
  )
}

export async function derivePinWrappingKey(
  pin: string,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  )
  return await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function generateDeviceWrappingKey(): Promise<CryptoKey> {
  return await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export function isWebAuthnPrfSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials?.get === 'function'
  )
}

export async function createOrGetPasskeyPrfKey(
  vaultId: string,
  salt: Uint8Array<ArrayBuffer>,
  existingCredentialId?: ArrayBuffer
): Promise<{ key: CryptoKey; credentialId: ArrayBuffer }> {
  if (!isWebAuthnPrfSupported()) {
    throw new Error('Passkey PRF is not supported in this browser.')
  }

  let credentialId = existingCredentialId
  let prfOutput: ArrayBuffer | undefined

  if (!credentialId) {
    const userId = crypto.getRandomValues(new Uint8Array(16))
    const created = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Kepo Vault', id: window.location.hostname || 'localhost' },
        user: {
          id: userId,
          name: vaultId,
          displayName: `Kepo (${vaultId})`,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          userVerification: 'required',
        },
        extensions: {
          prf: { eval: { first: salt } },
        } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null

    if (!created) throw new Error('Passkey creation was cancelled.')
    credentialId = created.rawId
    const ext = created.getClientExtensionResults() as {
      prf?: { results?: { first?: ArrayBuffer } }
    }
    prfOutput = ext.prf?.results?.first
  }

  if (!prfOutput) {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: credentialId }],
        userVerification: 'required',
        extensions: {
          prf: { eval: { first: salt } },
        } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null

    if (!assertion) throw new Error('Passkey verification was cancelled.')
    const ext = assertion.getClientExtensionResults() as {
      prf?: { results?: { first?: ArrayBuffer } }
    }
    prfOutput = ext.prf?.results?.first
  }

  if (!prfOutput) {
    throw new Error(
      'This authenticator did not return WebAuthn PRF output. Use Quick PIN instead.'
    )
  }

  const hkdfBase = await crypto.subtle.importKey(
    'raw',
    prfOutput,
    'HKDF',
    false,
    ['deriveKey']
  )
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      salt,
      info: new TextEncoder().encode(`kepo-wrap:${vaultId}`),
      hash: 'SHA-256',
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )

  return { key, credentialId }
}

export async function wrapSecretPayload(
  key: CryptoKey,
  payload: SecretPayload,
  aad: Uint8Array<ArrayBuffer>
): Promise<WrappedSecret> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    plaintext
  )
  plaintext.fill(0)
  return { iv, ciphertext }
}

export async function unwrapSecretPayload(
  key: CryptoKey,
  wrapped: WrappedSecret,
  aad: Uint8Array<ArrayBuffer>
): Promise<SecretPayload> {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: wrapped.iv, additionalData: aad },
    key,
    wrapped.ciphertext
  )
  const decoded = new TextDecoder().decode(plaintext)
  new Uint8Array(plaintext).fill(0)
  return JSON.parse(decoded) as SecretPayload
}
