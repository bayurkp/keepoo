import { argon2d, argon2id } from 'hash-wasm'

interface Argon2WorkerRequest {
  id: number
  password: ArrayBuffer
  salt: ArrayBuffer
  memory: number
  iterations: number
  length: number
  parallelism: number
  isArgon2id: boolean
}

self.onmessage = async (event: MessageEvent<Argon2WorkerRequest>) => {
  const {
    id,
    password,
    salt,
    memory,
    iterations,
    length,
    parallelism,
    isArgon2id,
  } = event.data
  try {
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
    const buffer = copy.buffer
    self.postMessage({ id, buffer }, { transfer: [buffer] })
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : 'Argon2 worker failed',
    })
  }
}
