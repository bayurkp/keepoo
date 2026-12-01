import { createDatabase, getEntryFieldText, setEntryField } from '@/core/kdbx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { useVaultStore } from '@/stores/vault-store'
import { VaultWorkspace } from './VaultWorkspace'

const navigateMock = vi.fn()

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

describe('VaultWorkspace (TDD)', () => {
  beforeEach(async () => {
    useVaultStore.getState().lockVault()
    vi.clearAllMocks()
    const db = await createDatabase({
      name: 'Work Vault',
      password: 'test-password',
    })
    const entry = db.createEntry(db.getDefaultGroup())
    setEntryField(entry, 'Title', 'GitHub Main', false)
    setEntryField(entry, 'UserName', 'bayurkp', false)
    setEntryField(entry, 'Password', 'hidden-pass-123', true)
    setEntryField(entry, 'URL', 'https://github.com', false)

    useVaultStore.getState().openVault({
      db,
      fileName: 'work.kdbx',
      sourceKind: 'local',
      credentials: { password: 'test-password' },
    })
  })

  it('renders vault entries and filters by search without matching protected passwords', async () => {
    const screen = await render(<VaultWorkspace />)

    await expect.element(screen.getByText('GitHub Main')).toBeInTheDocument()
    await expect.element(screen.getByText('bayurkp')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholder(/search entries/i)
    await userEvent.fill(searchInput, 'hidden-pass-123')
    await expect
      .element(screen.getByText('GitHub Main'))
      .not.toBeInTheDocument()

    await userEvent.fill(searchInput, 'github')
    await expect.element(screen.getByText('GitHub Main')).toBeInTheDocument()
  })

  it('creates a new entry and marks the vault dirty', async () => {
    const screen = await render(<VaultWorkspace />)

    await userEvent.click(screen.getByRole('button', { name: /new entry/i }))
    await userEvent.fill(screen.getByLabelText(/^title$/i), 'Cloudflare')
    await userEvent.fill(
      screen.getByLabelText(/^username$/i),
      'ops@example.com'
    )
    await userEvent.fill(screen.getByLabelText(/^password$/i), 'cf-secret-999')
    await userEvent.click(screen.getByRole('button', { name: /save entry/i }))

    await expect.element(screen.getByText('Cloudflare')).toBeInTheDocument()
    expect(useVaultStore.getState().isDirty).toBe(true)

    const entries = useVaultStore.getState().db!.getDefaultGroup().entries
    const created = entries.find(
      (item) => getEntryFieldText(item, 'Title') === 'Cloudflare'
    )
    expect(created).toBeDefined()
    expect(getEntryFieldText(created!, 'Password')).toBe('cf-secret-999')
  })

  it('locks the vault and clears decrypted state', async () => {
    const screen = await render(<VaultWorkspace />)

    await userEvent.click(screen.getByRole('button', { name: /lock vault/i }))

    expect(useVaultStore.getState().db).toBeNull()
    expect(navigateMock).toHaveBeenCalledWith({ to: '/' })
  })
})
