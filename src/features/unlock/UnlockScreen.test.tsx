import { createDatabase, saveDatabase, setEntryField } from '@/core/kdbx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useVaultStore } from '@/stores/vault-store'
import { UnlockScreen } from './UnlockScreen'

const navigateMock = vi.fn()

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

describe('UnlockScreen (TDD)', () => {
  beforeEach(() => {
    useVaultStore.getState().lockVault()
    vi.clearAllMocks()
  })

  it('creates a new vault and opens it in useVaultStore', async () => {
    const screen = await render(<UnlockScreen />)

    await userEvent.click(screen.getByRole('tab', { name: /create vault/i }))
    await userEvent.fill(screen.getByLabelText(/vault name/i), 'Personal Keys')
    await userEvent.fill(
      screen.getByLabelText(/^master password$/i),
      'super-secret-master'
    )
    await userEvent.fill(
      screen.getByLabelText(/confirm password/i),
      'super-secret-master'
    )
    await userEvent.click(
      screen.getByRole('button', { name: /create & open vault/i })
    )

    await vi.waitFor(() => {
      const state = useVaultStore.getState()
      expect(state.db).not.toBeNull()
      expect(state.db?.meta.name).toBe('Personal Keys')
      expect(navigateMock).toHaveBeenCalledWith({ to: '/vault' })
    })
  })

  it('unlocks a local .kdbx file and shows an error on wrong password', async () => {
    const db = await createDatabase({
      name: 'Local Test',
      password: 'valid-password',
    })
    const entry = db.createEntry(db.getDefaultGroup())
    setEntryField(entry, 'Title', 'GitLab', false)
    const bytes = await saveDatabase(db)
    const file = new File([bytes], 'test.kdbx', {
      type: 'application/octet-stream',
    })

    const screen = await render(<UnlockScreen />)
    const fileInput = screen.getByLabelText(/kdbx database file/i)
    await userEvent.upload(fileInput, file)

    await userEvent.fill(
      screen.getByLabelText(/^master password$/i),
      'wrong-pass'
    )
    await userEvent.click(screen.getByRole('button', { name: /unlock vault/i }))

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(/invalid|credential|key/i)

    await userEvent.fill(
      screen.getByLabelText(/^master password$/i),
      'valid-password'
    )
    await userEvent.click(screen.getByRole('button', { name: /unlock vault/i }))

    await vi.waitFor(() => {
      expect(useVaultStore.getState().db).not.toBeNull()
      expect(useVaultStore.getState().fileName).toBe('test.kdbx')
      expect(navigateMock).toHaveBeenCalledWith({ to: '/vault' })
    })
  })
})
