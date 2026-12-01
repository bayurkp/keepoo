import { createDatabase, setEntryField } from '@/core/kdbx'
import { clearCookies } from '@/test-utils/cookies'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { useVaultStore } from '@/stores/vault-store'
import { ThemeProvider } from '@/context/theme-provider'
import { ThemeSwitch } from '@/components/theme-switch'
import { VaultWorkspace } from './VaultWorkspace'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  }
})

describe('Vault Light/Dark Mode & Mobile Layout (TDD)', () => {
  beforeEach(async () => {
    clearCookies()
    document.documentElement.classList.remove('light', 'dark')
    useVaultStore.getState().lockVault()
    const db = await createDatabase({ name: 'Theme Vault', password: 'pw' })
    const entry = db.createEntry(db.getDefaultGroup())
    setEntryField(entry, 'Title', 'Mobile Entry', false)
    setEntryField(entry, 'UserName', 'alice', false)
    useVaultStore.getState().openVault({
      db,
      fileName: 'theme.kdbx',
      sourceKind: 'local',
      credentials: { password: 'pw' },
    })
  })

  it('switches cleanly between Light Mode and Dark Mode on the Vault workspace', async () => {
    const screen = await render(
      <ThemeProvider defaultTheme='light'>
        <div className='bg-background p-4 text-foreground'>
          <ThemeSwitch />
          <VaultWorkspace />
        </div>
      </ThemeProvider>
    )

    expect(document.documentElement.classList.contains('light')).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: /toggle theme/i }))
    await userEvent.click(screen.getByRole('menuitem', { name: /dark/i }))

    await vi.waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true)
    })

    await userEvent.click(screen.getByRole('button', { name: /toggle theme/i }))
    await userEvent.click(screen.getByRole('menuitem', { name: /light/i }))

    await vi.waitFor(() => {
      expect(document.documentElement.classList.contains('light')).toBe(true)
    })
  })

  it('fits a 375px mobile viewport without horizontal page overflow', async () => {
    await page.viewport(375, 812)
    await render(
      <ThemeProvider defaultTheme='dark'>
        <div className='bg-background p-3 text-foreground'>
          <VaultWorkspace />
        </div>
      </ThemeProvider>
    )

    await vi.waitFor(() => {
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
        document.documentElement.clientWidth
      )
    })
  })
})
