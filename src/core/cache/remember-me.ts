import {
  buildWrapAad,
  createOrGetPasskeyPrfKey,
  derivePinWrappingKey,
  generateDeviceWrappingKey,
  type RememberProtectionMode,
  type SecretPayload,
  unwrapSecretPayload,
  wrapSecretPayload,
} from '@/core/crypto'
import { type UnlockCredentialsInput } from '@/core/kdbx'

export type RememberDuration = 'off' | '1d' | '7d'

export interface RememberedVaultMeta {
  vaultId: string
  label: string
  mode: RememberProtectionMode
  expiresAt: number
  failedAttempts: number
}

interface StoredRememberRecord extends RememberedVaultMeta {
  salt: Uint8Array<ArrayBuffer>
  iv: Uint8Array<ArrayBuffer>
  ciphertext: ArrayBuffer
  deviceKey?: CryptoKey
  passkeyCredentialId?: ArrayBuffer
}

const DB_NAME = 'kepo-remember-cache'
const STORE_NAME = 'vault-keys'
const DB_VERSION = 1
const MAX_PIN_ATTEMPTS = 5

const DURATION_MS: Record<Exclude<RememberDuration, 'off'>, number> = {
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

function decodeBase64(text: string): Uint8Array {
  const binary = atob(text)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'vaultId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB cache'))
  })
}

async function readRecord(
  vaultId: string
): Promise<StoredRememberRecord | null> {
  const db = await openCacheDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(vaultId)
      req.onsuccess = () =>
        resolve((req.result as StoredRememberRecord | undefined) ?? null)
      req.onerror = () =>
        reject(req.error ?? new Error('IndexedDB read failed'))
    })
  } finally {
    db.close()
  }
}

async function writeRecord(record: StoredRememberRecord): Promise<void> {
  const db = await openCacheDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(record)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'))
    })
  } finally {
    db.close()
  }
}

export async function forgetRememberedVault(vaultId: string): Promise<void> {
  const db = await openCacheDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(vaultId)
      tx.oncomplete = () => resolve()
      tx.onerror = () =>
        reject(tx.error ?? new Error('IndexedDB delete failed'))
    })
  } finally {
    db.close()
  }
}

export async function purgeAllRememberedVaults(): Promise<void> {
  const db = await openCacheDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'))
    })
  } finally {
    db.close()
  }
}

export async function listRememberedVaults(
  nowMs: number = Date.now()
): Promise<RememberedVaultMeta[]> {
  const db = await openCacheDb()
  try {
    const records = await new Promise<StoredRememberRecord[]>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () =>
          resolve((req.result as StoredRememberRecord[]) ?? [])
        req.onerror = () =>
          reject(req.error ?? new Error('IndexedDB list failed'))
      }
    )

    const active: RememberedVaultMeta[] = []
    for (const rec of records) {
      if (nowMs >= rec.expiresAt) {
        await forgetRememberedVault(rec.vaultId)
      } else {
        active.push({
          vaultId: rec.vaultId,
          label: rec.label,
          mode: rec.mode,
          expiresAt: rec.expiresAt,
          failedAttempts: rec.failedAttempts,
        })
      }
    }
    return active
  } finally {
    db.close()
  }
}

export async function getRememberedMeta(
  vaultId: string,
  nowMs: number = Date.now()
): Promise<RememberedVaultMeta | null> {
  const record = await readRecord(vaultId)
  if (!record) return null
  if (nowMs >= record.expiresAt) {
    await forgetRememberedVault(vaultId)
    return null
  }
  return {
    vaultId: record.vaultId,
    label: record.label,
    mode: record.mode,
    expiresAt: record.expiresAt,
    failedAttempts: record.failedAttempts,
  }
}

export async function rememberVaultCredentials(params: {
  vaultId: string
  label: string
  duration: Exclude<RememberDuration, 'off'>
  mode: RememberProtectionMode
  pin?: string
  credentials: UnlockCredentialsInput
  nowMs?: number
}): Promise<void> {
  const now = params.nowMs ?? Date.now()
  const expiresAt = now + DURATION_MS[params.duration]
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const aad = buildWrapAad({
    vaultId: params.vaultId,
    expiresAt,
    mode: params.mode,
  })

  const payload: SecretPayload = {
    password: params.credentials.password,
    keyFileBase64: params.credentials.keyFile
      ? encodeBase64(params.credentials.keyFile)
      : undefined,
  }

  let wrappingKey: CryptoKey
  let deviceKey: CryptoKey | undefined
  let passkeyCredentialId: ArrayBuffer | undefined

  if (params.mode === 'pin') {
    if (!params.pin || params.pin.length < 4) {
      throw new Error('Quick PIN must be at least 4 characters.')
    }
    wrappingKey = await derivePinWrappingKey(params.pin, salt)
  } else if (params.mode === 'passkey') {
    const passkey = await createOrGetPasskeyPrfKey(params.vaultId, salt)
    wrappingKey = passkey.key
    passkeyCredentialId = passkey.credentialId
  } else {
    deviceKey = await generateDeviceWrappingKey()
    wrappingKey = deviceKey
  }

  const wrapped = await wrapSecretPayload(wrappingKey, payload, aad)

  await writeRecord({
    vaultId: params.vaultId,
    label: params.label,
    mode: params.mode,
    expiresAt,
    failedAttempts: 0,
    salt,
    iv: wrapped.iv,
    ciphertext: wrapped.ciphertext,
    deviceKey,
    passkeyCredentialId,
  })
}

export async function unlockFromRememberedCache(params: {
  vaultId: string
  pin?: string
  nowMs?: number
}): Promise<UnlockCredentialsInput> {
  const now = params.nowMs ?? Date.now()
  const record = await readRecord(params.vaultId)
  if (!record) {
    throw new Error('No remembered credentials found for this vault.')
  }
  if (now >= record.expiresAt) {
    await forgetRememberedVault(params.vaultId)
    throw new Error(
      'Remembered session expired. Enter your master credentials.'
    )
  }

  const aad = buildWrapAad({
    vaultId: record.vaultId,
    expiresAt: record.expiresAt,
    mode: record.mode,
  })

  let key: CryptoKey
  if (record.mode === 'pin') {
    if (!params.pin) {
      throw new Error('Enter your Quick PIN.')
    }
    key = await derivePinWrappingKey(params.pin, record.salt)
  } else if (record.mode === 'passkey') {
    const passkey = await createOrGetPasskeyPrfKey(
      record.vaultId,
      record.salt,
      record.passkeyCredentialId
    )
    key = passkey.key
  } else {
    if (!record.deviceKey) {
      await forgetRememberedVault(record.vaultId)
      throw new Error('Device key missing; cached session cleared.')
    }
    key = record.deviceKey
  }

  try {
    const payload = await unwrapSecretPayload(
      key,
      { iv: record.iv, ciphertext: record.ciphertext },
      aad
    )
    if (record.failedAttempts > 0) {
      await writeRecord({ ...record, failedAttempts: 0 })
    }
    return {
      password: payload.password,
      keyFile: payload.keyFileBase64
        ? decodeBase64(payload.keyFileBase64)
        : null,
    }
  } catch {
    if (record.mode === 'pin') {
      const nextAttempts = record.failedAttempts + 1
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        await forgetRememberedVault(record.vaultId)
        throw new Error(
          'Too many invalid Quick PIN attempts. Cached key was wiped.'
        )
      }
      await writeRecord({ ...record, failedAttempts: nextAttempts })
      throw new Error(
        `Invalid Quick PIN (${MAX_PIN_ATTEMPTS - nextAttempts} attempts left).`
      )
    }
    throw new Error('Failed to decrypt remembered credentials.')
  }
}
