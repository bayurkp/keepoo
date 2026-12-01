# DESIGN.md — Kepo (`keepoo`)

Design system for Kepo, derived from `shadcn-admin`'s Tailwind CSS v4 + shadcn/ui token architecture and tailored for a high-trust, calm password manager UI.

## Core Visual Principles

1. **Both Light Mode and Dark Mode are first-class.**
   - Powered by `ThemeProvider` (`light` | `dark` | `system`, persisted in `vite-ui-theme` cookie) and CSS custom properties in `src/styles/theme.css` with `@custom-variant dark (&:is(.dark *));`.
   - Every new screen, dialog, diff table, and badge MUST be verified in **both** light and dark modes (never hardcode `bg-white`, `text-black`, or raw hex colors in components).
2. **Calm, legible security UI.**
   - High contrast for readable fields, monospace (`ui-monospace`) for passwords, hashes (`sha256Checksum`), timestamps, file sizes, and TOTP codes (`tabular-nums`).
   - Sensitive values (passwords, key-file hashes, TOTP secrets) are masked by default with explicit reveal/copy controls and clear visual feedback (copy countdown / auto-clear indicator).
3. **Effort scales with reversibility.**
   - Frequent safe actions (copy username/password, toggle dark mode, search entries) are one click or keyboard shortcut (`Cmd/Ctrl+K`, `Cmd/Ctrl+F`).
   - Re-usable destructive actions (move entry to Recycle Bin) vs irreversible actions (permanently empty bin, overwrite backup target, purge Remember Me cache) require progressively stronger confirmation (`AlertDialog`).

## Color Tokens (`src/styles/theme.css`)

Kepo inherits `shadcn-admin`'s slate-tinted OKLCH palette so light and dark surfaces stay crisp without harsh pure-black glare:

| Role | Light (`:root`) | Dark (`.dark`) | Usage |
|---|---|---|---|
| Canvas | `--background` (`oklch(1 0 0)`) | `oklch(0.129 0.042 264.695)` | App background |
| Elevated surface | `--card` (`oklch(1 0 0)`) | `oklch(0.14 0.04 259.21)` | Vault cards, unlock card, backup diff cards |
| Primary action | `--primary` (`oklch(0.208 0.042 265.755)`) | `oklch(0.929 0.013 255.508)` | Unlock, Save to Drive, Sync Backup |
| Muted text | `--muted-foreground` (`oklch(0.554 0.046 257.417)`) | `oklch(0.704 0.04 256.788)` | Metadata, timestamps, secondary hints |
| Hairlines | `--border` (`oklch(0.929 0.013 255.508)`) | `oklch(1 0 0 / 10%)` | Dividers, table rows, sidebar borders |
| Danger / conflict | `--destructive` (`oklch(0.577 0.245 27.325)`) | `oklch(0.704 0.191 22.216)` | Delete permanently, hash mismatch, expired cache |
| Sidebar | `--sidebar` (`var(--background)`) | `--sidebar` | Group tree & Drive source switcher |

Semantic status badges (used in Drive Sync & Backup Comparison):
- **Synced / Match**: Emerald subtle surface (`bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20`)
- **Ahead / Newer / Unsaved**: Amber subtle surface (`bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20`)
- **Conflict / Error**: Destructive token (`bg-destructive/10 text-destructive border-destructive/20`)

## Typography

- **UI Sans**: `Inter` (primary UI copy, labels, navigation) and `Manrope` (optional display/headings via `FontProvider`).
- **Monospace**: System/Tailwind `font-mono tabular-nums` for passwords, OTP codes (`123 456`), SHA-256 digests (truncated `8f3a…c912` with copy), byte sizes (`142.4 KB`), and ISO/local timestamps.
- **No horizontal scroll on narrow viewports**: Keep mobile (`~375px`) layouts single-column with sheet/drawer group navigation.

## Layout & Navigation Architecture

- **Unlocked Vault Shell** (reuses `AuthenticatedLayout` + `AppSidebar` + `Header` with `ThemeSwitch` + `CommandMenu`):
  - **Sidebar**: Vault Group tree (including Recycle Bin), quick filters (All Entries, Expiring, With TOTP), and Cloud/Backup status pill.
  - **Main Workspace**:
    - `/vault` — Entry list (TanStack Table) + Entry detail/edit drawer or split pane (Standard fields, Protected/Custom fields, TOTP live ring, Password Generator, Attachments, History).
    - `/sync` — Google Drive connection, revision status, and Cross-Drive Backup Comparison view (side-by-side primary vs backup card: file size, `modifiedTime`, `sha256Checksum`, `headRevisionId`, sync/merge actions).
    - `/settings` — Security (auto-lock timeout, clipboard clear timeout, Remember Me 1d/7d cache & Quick PIN/Passkey manager), Appearance (Light/Dark/System theme, font), and Credits/Licenses.
- **Locked / Landing Screen**:
  - Centered unlock card supporting: Open from Google Drive, Open local `.kdbx`, Create new database, or Resume from encrypted "Remember Me" cache (with TTL countdown and "Forget cached key" action).
