import { useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useVaultStore } from '@/stores/vault-store'

export function AutoLockWatcher() {
  const navigate = useNavigate()
  const db = useVaultStore((s) => s.db)
  const isDirty = useVaultStore((s) => s.isDirty)
  const autoLockSeconds = useVaultStore(
    (s) => s.securitySettings.autoLockSeconds
  )
  const lockVault = useVaultStore((s) => s.lockVault)

  useEffect(() => {
    if (!db) return

    let timeout: ReturnType<typeof setTimeout> | null = null
    const resetTimer = () => {
      if (timeout !== null) clearTimeout(timeout)
      timeout = setTimeout(() => {
        lockVault()
        toast.info('Vault locked due to inactivity.')
        void navigate({ to: '/' })
      }, autoLockSeconds * 1000)
    }

    resetTimer()
    window.addEventListener('pointerdown', resetTimer, { passive: true })
    window.addEventListener('keydown', resetTimer, { passive: true })

    return () => {
      if (timeout !== null) clearTimeout(timeout)
      window.removeEventListener('pointerdown', resetTimer)
      window.removeEventListener('keydown', resetTimer)
    }
  }, [db, autoLockSeconds, lockVault, navigate])

  useEffect(() => {
    if (!isDirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  return null
}
