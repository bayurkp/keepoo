# AGENTS.md — Kepo (`keepoo`)

Client-side, zero-backend KeePass (`.kdbx`) web vault built with React, TypeScript, Vite, and shadcn/ui.

**Authorities — read before making product, design, or architectural changes:**
- `PRODUCT.md` — product scope, security boundaries, and phased roadmap.
- `DESIGN.md` — visual system, light/dark mode tokens, typography, and layout rules.
- `THIRD_PARTY_NOTICES.md` — upstream licenses and attribution rules.
- `openspec/specs/` — functional requirements per capability.
- `openspec/changes/` — active OpenSpec proposals, designs, and task checklists.

## Tech Stack

- **Runtime**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + shadcn/ui (Radix UI, `new-york` style)
- **Routing & State**: TanStack Router (file-based routes in `src/routes/`), TanStack Table, Zustand, React Hook Form + Zod
- **Quality & Testing**: ESLint, Prettier, TypeScript (`tsc -b`), Knip, Vitest (`--browser.headless` via Playwright Chromium)
- **Package Manager**: `corepack pnpm` (pinned `pnpm@12.23.0` in `package.json`)

## Commands

| Command | Purpose |
|---|---|
| `corepack pnpm dev` | Start Vite dev server |
| `corepack pnpm lint` | Run ESLint across repository |
| `corepack pnpm format:check` | Verify Prettier formatting |
| `corepack pnpm format` | Auto-format with Prettier |
| `corepack pnpm build` | Run `tsc -b` + `vite build` |
| `corepack pnpm test` | Run Vitest browser test suite |
| `corepack pnpm knip` | Check for unused files/exports/deps |

Verification baseline before every commit: **`lint` + `format:check` + `build` + `test` must pass**.

## Target Directory Structure

Keep template UI primitives intact while organizing Kepo features cleanly:

```text
src/
├── components/
│   ├── ui/               # shadcn/ui primitives (derived from shadcn-admin; keep light/dark safe)
│   └── layout/           # AppShell, Sidebar, Header, ThemeSwitch
├── context/              # ThemeProvider (light/dark/system), FontProvider, LayoutProvider, SearchProvider
├── core/                 # Pure domain & browser-crypto modules (no UI imports)
│   ├── kdbx/             # KDBX 3.1/4.x wrapper/engine, TOTP, password generator, merge helpers
│   ├── crypto/           # WebCrypto AES-GCM wrapping, PBKDF2/WebAuthn PRF, SHA-256 helpers
│   ├── storage/          # StorageProvider interface + Google Drive & local adapters
│   └── cache/            # Encrypted IndexedDB Remember-Me cache with TTL
├── features/             # Feature-sliced UI modules (vault, sync, backup, unlock, settings)
├── routes/               # TanStack Router file routes
└── stores/               # In-memory Zustand stores (decrypted vault NEVER persisted to storage)
```

Import rules:
- `features/` may import `core/`, `components/`, `stores/`, `hooks/`, `lib/`.
- `core/` MUST remain UI-framework-agnostic (no React/DOM imports except explicit browser APIs in `core/storage/` or `core/cache/`) so logic is cleanly unit-tested.

## Security & Privacy Rules (Non-Negotiable)

1. **Zero plaintext persistence**: Never write master passwords, key-file bytes, or decrypted entry fields to `localStorage`, `sessionStorage`, cookies, URL params, or console logs.
2. **Encrypted cache only**: The optional "Remember Me" feature (1 day / 7 days) may store only AES-256-GCM encrypted wrap material in `IndexedDB` with an explicit expiration timestamp and instant purge.
3. **Strict URL sanitization**: Entry URLs opened in a new tab MUST be validated to `http:` or `https:` only (block `javascript:`, `data:`, etc.).
4. **Optimistic Drive concurrency**: Never overwrite a Drive `.kdbx` file blindly; check `headRevisionId` / `sha256Checksum` and offer KeePass merge on mismatch.
5. **Light & Dark mode parity**: Never hardcode light-only or dark-only colors; always use semantic CSS tokens (`bg-background`, `text-foreground`, `border-border`, etc.).

## Attribution & Licensing Rules

- **Never claim third-party code or templates as original work.**
- Retain upstream MIT notices in `LICENSE` and `THIRD_PARTY_NOTICES.md`.
- If adapting any code from `keepass-web/source-application` (MIT) or `satnaing/shadcn-admin` (MIT), preserve their original copyright headers and add an entry to `THIRD_PARTY_NOTICES.md`.
- Do **not** copy code from Apache-2.0 (`gesellix/keepass-node`) or GPL repositories into this MIT codebase.

## OpenSpec Workflow & Skills

Every new feature or refactor follows OpenSpec:
1. `openspec-propose` → create/update `proposal.md`, `specs/<capability>/spec.md`, `design.md`, `tasks.md`
2. `openspec-apply-change` → implement tasks with tests
3. `openspec-sync-specs` → sync delta specs to `openspec/specs/`
4. `openspec-archive-change` → archive completed change
5. Commit cleanly using Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`) after verification passes.

Project-local skills live in `.agents/skills/`:
- `openspec-*` (spec-driven workflow)
- `shadcn` (component patterns & Tailwind v4 tokens)
- `vercel-react-best-practices` & `frontend-ui-engineering` (React 19 + accessibility + responsive UI)
- `security-and-hardening` (crypto/auth/XSS/storage hygiene)
- `code-style` & `test-driven-development`
