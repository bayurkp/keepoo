import { argon2d, argon2id } from 'hash-wasm'
import { CryptoEngine } from 'kdbxweb'

let initialized = false
let workerInstance: Worker | null = null
let nextRequestId = 1

const pendingRequests = new Map<
  number,
  { resolve: (buf: ArrayBuffer) => void; reject: (err: Error) => void }
>()

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (workerInstance) return workerInstance
  try {
    workerInstance = new Worker(
      new URL('./argon2.worker.ts', import.meta.url),
      {
        type: 'module',
      }
    )
    workerInstance.onmessage = (
      event: MessageEvent<{ id: number; buffer?: ArrayBuffer; error?: string }>
    ) => {
      const pending = pendingRequests.get(event.data.id)
      if (!pending) return
      pendingRequests.delete(event.data.id)
      if (event.data.buffer) {
        pending.resolve(event.data.buffer)
      } else {
        pending.reject(new Error(event.data.error ?? 'Argon2 worker failed'))
      }
    }
    workerInstance.onerror = () => {
      workerInstance = null
      for (const pending of pendingRequests.values()) {
        pending.reject(new Error('Argon2 worker error'))
      }
      pendingRequests.clear()
    }
    return workerInstance
  } catch {
    return null
  }
}

async function runArgon2Direct(
  password: ArrayBuffer,
  salt: ArrayBuffer,
  memory: number,
  iterations: number,
  length: number,
  parallelism: number,
  isArgon2id: boolean
): Promise<ArrayBuffer> {
  const fn = isArgon2id ? argon2id : argon2d
  const hash = await fn({
    password: new Uint8Array(password),
    salt: new Uint8Array(salt),
    memorySize: memory,
    iterations,
    parallelism,
    hashLength: length,
    outputType: 'binary',
  })
  const copy = new Uint8Array(hash.byteLength)
  copy.set(hash)
  return copy.buffer
}

export function initKdbxCrypto(): void {
  if (initialized) return
  initialized = true

  CryptoEngine.setArgon2Impl(
    async (
      password,
      salt,
      memory,
      iterations,
      length,
      parallelism,
      type,
      _version
    ) => {
      const isArgon2id = type === CryptoEngine.Argon2TypeArgon2id
      const worker = getWorker()
      if (!worker) {
        return runArgon2Direct(
          password,
          salt,
          memory,
          iterations,
          length,
          parallelism,
          isArgon2id
        )
      }

      try {
        return await new Promise<ArrayBuffer>((resolve, reject) => {
          const id = nextRequestId++
          pendingRequests.set(id, { resolve, reject })
          const passwordCopy = password.slice(0)
          const saltCopy = salt.slice(0)
          worker.postMessage(
            {
              id,
              password: passwordCopy,
              salt: saltCopy,
              memory,
              iterations,
              length,
              parallelism,
              isArgon2id,
            },
            [passwordCopy, saltCopy]
          )
        })
      } catch {
        return runArgon2Direct(
          password,
          salt,
          memory,
          iterations,
          length,
          parallelism,
          isArgon2id
        )
      }
    }
  )
}
