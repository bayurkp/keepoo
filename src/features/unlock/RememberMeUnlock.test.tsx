import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { purgeAllRememberedVaults } from '@/core/cache'
import { createDatabase, saveDatabase } from '@/core/kdbx'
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

describe('UnlockScreen Remember Me flow (TDD)', () => {
  beforeEach(async () => {
    useVaultStore.getState().lockVault()
    await purgeAllRememberedVaults()
    vi.clearAllMocks()
  })

  it('caches encrypted Quick PIN session for 1 day and resumes unlock with Quick PIN', async () => {
    const db = await createDatabase({
      name: 'Remember Vault',
      password: 'long-master-password',
    })
    const bytes = await saveDatabase(db)
    const file = new File([bytes], 'remember.kdbx', {
      type: 'application/octet-stream',
    })

    const screen = await render(<UnlockScreen />)
    await userEvent.upload(
      screen.getByLabelText(/kdbx database file/i),
      file
    )
    await userEvent.fill(
      screen.getByLabelText(/^master password$/i),
      'long-master-password'
    )

    // Enable Remember Me for 1 day with Quick PIN
    await userEvent.selectOptions(
      screen.getByLabelText(/remember me/i),
      '1d'
    )
    await userEvent.fill(screen.getByLabelText(/quick pin/i), '987654')
    await userEvent.click(screen.getByRole('button', { name: /unlock vault/i }))

    await vi.waitFor(() => {
      expect(useVaultStore.getState().db).not.toBeNull()
    })

    // Lock and re-render UnlockScreen, pick file again -> Resume with Quick PIN
    await screen.unmount()
    useVaultStore.getState().lockVault()
    const screen2 = await render(<UnlockScreen />)
    await userEvent.upload(
      screen2.getByLabelText(/kdbx database file/i),
      file
    )

    await expect
      .element(screen2.getByText(/remembered session available/i))
      .toBeInTheDocument()
    await userEvent.fill(screen2.getByLabelText(/enter quick pin/i), '987654')
    await userEvent.click(
      screen2.getByRole('button', { name: /resume with quick pin/i })
    )

    await vi.waitFor(() => {
      expect(useVaultStore.getState().db).not.toBeNull()
    })
  })
})
