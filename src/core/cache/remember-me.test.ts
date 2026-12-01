import { beforeEach, describe, expect, it } from 'vitest'
import {
  getRememberedMeta,
  listRememberedVaults,
  purgeAllRememberedVaults,
  rememberVaultCredentials,
  unlockFromRememberedCache,
} from './remember-me'

describe('remember-me cache (TDD)', () => {
  beforeEach(async () => {
    localStorage.clear()
    sessionStorage.clear()
    await purgeAllRememberedVaults()
  })

  it('stores encrypted credentials in IndexedDB (never localStorage) and unwraps via Quick PIN', async () => {
    await rememberVaultCredentials({
      vaultId: 'local:personal.kdbx',
      label: 'personal.kdbx',
      duration: '1d',
      mode: 'pin',
      pin: '654321',
      credentials: { password: 'my-master-password' },
    })

    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)

    const meta = await getRememberedMeta('local:personal.kdbx')
    expect(meta).not.toBeNull()
    expect(meta?.mode).toBe('pin')

    const creds = await unlockFromRememberedCache({
      vaultId: 'local:personal.kdbx',
      pin: '654321',
    })
    expect(creds.password).toBe('my-master-password')
  })

  it('supports 7-day device-key wrap and purges immediately once expired', async () => {
    const now = Date.now()
    await rememberVaultCredentials({
      vaultId: 'gdrive:file-7d',
      label: 'cloud.kdbx',
      duration: '7d',
      mode: 'device-key',
      credentials: { password: 'cloud-password' },
      nowMs: now,
    })

    const active = await getRememberedMeta('gdrive:file-7d', now + 1000)
    expect(active).not.toBeNull()

    const unlocked = await unlockFromRememberedCache({
      vaultId: 'gdrive:file-7d',
      nowMs: now + 1000,
    })
    expect(unlocked.password).toBe('cloud-password')

    // Past 7 days -> auto-purged
    const expired = await getRememberedMeta(
      'gdrive:file-7d',
      now + 7 * 24 * 60 * 60 * 1000 + 1
    )
    expect(expired).toBeNull()
    expect(await listRememberedVaults()).toHaveLength(0)
  })

  it('wipes cached entry after 5 consecutive wrong Quick PIN attempts', async () => {
    await rememberVaultCredentials({
      vaultId: 'local:lockout.kdbx',
      label: 'lockout.kdbx',
      duration: '1d',
      mode: 'pin',
      pin: '112233',
      credentials: { password: 'secret-value' },
    })

    for (let i = 0; i < 4; i += 1) {
      await expect(
        unlockFromRememberedCache({
          vaultId: 'local:lockout.kdbx',
          pin: '000000',
        })
      ).rejects.toThrow(/invalid quick pin/i)
    }

    // 5th failure wipes the record
    await expect(
      unlockFromRememberedCache({
        vaultId: 'local:lockout.kdbx',
        pin: '000000',
      })
    ).rejects.toThrow(/wiped|locked/i)

    expect(await getRememberedMeta('local:lockout.kdbx')).toBeNull()
  })
})
