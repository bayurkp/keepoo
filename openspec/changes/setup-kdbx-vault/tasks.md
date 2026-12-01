# Tasks

## 1. Template Cleanup & Routing Shell

- [ ] 1.1 Remove `shadcn-admin` demo feature folders (`src/features/tasks`, `src/features/users`, `src/features/chats`, `src/features/apps`, demo auth pages) and update `src/routes/` to Kepo routes (`/`, `/vault`, `/sync`, `/settings`).
- [ ] 1.2 Update `AppSidebar`, `AppTitle`, `CommandMenu`, and `Header` (preserving `ThemeSwitch` for Light/Dark/System modes) to reflect Kepo navigation.

## 2. KDBX Engine & Crypto Primitives (`src/core/kdbx/`)

- [ ] 2.1 Implement/integrate KDBX 3.1/4.x parser, serializer, `Credentials`, and `mergeDocuments` behind a clean TypeScript facade in `src/core/kdbx/` (with full MIT attribution in `THIRD_PARTY_NOTICES.md`).
- [ ] 2.2 Implement TOTP parser/generator (`otpauth://totp` + `TimeOtp-*` + Steam), rejection-sampled `generatePassword`, and `openableUrl` validator in `src/core/kdbx/`.
- [ ] 2.3 Add Vitest unit tests covering KDBX 3.1/4.x round-trip open/save, invalid password rejection, TOTP vectors, password generator bounds, and URL scheme filtering.

## 3. Vault State & Local Vault UI (`src/features/vault/`)

- [ ] 3.1 Create in-memory `useVaultStore` (vault handle, dirty flag, active group, search query, auto-lock timer, clipboard clear timer) with zero persistent storage of plaintext.
- [ ] 3.2 Build Unlock & Create Vault screen (local `.kdbx` dropzone/file picker, master password + key file input, create new database dialog).
- [ ] 3.3 Build Vault workspace: Group tree sidebar (including Recycle Bin), TanStack Table entry list, Entry detail/edit drawer (protected fields, custom fields, live TOTP countdown, password generator popover, attachments, history).
- [ ] 3.4 Verify Light Mode, Dark Mode, responsive mobile width (~375px), `corepack pnpm lint`, `corepack pnpm format:check`, `corepack pnpm build`, and `corepack pnpm test`.
