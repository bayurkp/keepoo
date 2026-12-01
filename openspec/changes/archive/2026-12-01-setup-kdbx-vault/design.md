# Design

## Context

Kepo starts from the `shadcn-admin` Vite + React 19 + TypeScript + Tailwind CSS v4 shell (`AGENTS.md`, `DESIGN.md`). Existing demo routes (`tasks`, `users`, `chats`, `apps`) are placeholders that need to be replaced by Kepo's `.kdbx` vault engine and UI without breaking `ThemeProvider` (light/dark/system) or TanStack Router/Table ergonomics.

## Goals / Non-Goals

**Goals:**
- Pure browser KDBX 3.1/4.x support in `src/core/kdbx/` with zero backend dependencies.
- Clean separation between pure domain logic (`src/core/kdbx/`), in-memory session state (`src/stores/vault-store.ts`), and React UI (`src/features/vault/`).
- Full light/dark mode compatibility per `DESIGN.md`.

**Non-Goals:**
- Cloud Drive OAuth/sync (covered by `add-gdrive-sync`).
- Cross-Drive backup diffing (covered by `add-cross-drive-backup`).
- Persisted Remember Me cache (covered by `add-remember-me-cache`).

## Decisions

1. **KDBX Engine Choice (`kdbxweb` + `hash-wasm` in a Web Worker)**:
   - Install `kdbxweb` (MIT) and `hash-wasm` (MIT) via pnpm so all KDBX 3.1/4.x parsing, serialization, Argon2d/Argon2id WASM acceleration, and `merge` run natively in a Web Worker without copying third-party source modules into `src/` or blocking the React UI thread.
2. **In-Memory Store Only**:
   - Decrypted `Kdbx` instance and unlocked credentials stay strictly in `useVaultStore` (Zustand memory only), cleared on `lock()` and `beforeunload` warning when dirty.
3. **Route Cleanup & Portable Static Hosting**:
   - Replace demo routes with `/`, `/vault`, `/sync` (placeholder until `add-gdrive-sync`), and `/settings` (security + appearance).
   - Configure `vite.config.ts` with `base: process.env.VITE_BASE_PATH ?? '/'` and pass `basepath: import.meta.env.BASE_URL` to TanStack Router (plus SPA fallback for GitHub Pages) so both root deployments (`/`) and subpath deployments (`/<repo>/` for `bayurkp.github.io/keepoo` or forks) work seamlessly.

## Risks / Trade-offs

- **Pure-JS Argon2 speed**: Large Argon2 memory/iteration KDBX files can take 1-3s on the main thread; mitigate by running decryption in a Web Worker or keeping responsive loading state.
- **Browser clipboard permissions**: `navigator.clipboard.writeText` may fail when clearing in background tabs; fail gracefully and surface timer status in UI.
