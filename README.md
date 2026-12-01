# Kepo (`keepoo`)

> Static, client-side KeePass (`.kdbx`) web vault built with React, TypeScript, Vite, and shadcn/ui — designed to open databases directly from cloud storage (starting with Google Drive), compare & back up across drives, and support encrypted short-lived unlock caching.

## Core Capabilities

- **100% Client-Side Static SPA**: Deployable on GitHub Pages, Cloudflare Pages, or Netlify with zero backend server. All `.kdbx` decryption and encryption happens strictly in your browser.
- **Cloud Storage First (Google Drive → OneDrive / Local)**:
  - Open and save `.kdbx` files directly from Google Drive (`drive.file` + Google Picker).
  - **Cross-Drive Backup & Diff**: Connect a secondary Drive / backup target and compare metadata (`size`, `modifiedTime`, `sha256Checksum`, `headRevisionId`) before backing up or merging.
- **Encrypted "Remember Me" Cache (1 day / 1 week)**:
  - Optional time-bounded master-key/credential cache stored encrypted in `IndexedDB` (AES-256-GCM + WebCrypto / Quick PIN or Passkey unlock options) with explicit one-click revocation.
- **Light & Dark Mode**: Built-in `light`, `dark`, and `system` theme switching.

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite
- **UI & Styling**: Tailwind CSS v4 + shadcn/ui (Radix UI) + Lucide Icons
- **Routing & State**: TanStack Router + TanStack Table + Zustand + React Hook Form + Zod
- **Testing & Quality**: Vitest (Browser / Playwright) + ESLint + Prettier + Knip
- **Spec-Driven Workflow**: [OpenSpec](./openspec) + [AGENTS.md](./AGENTS.md) + [DESIGN.md](./DESIGN.md)

## Getting Started

```bash
corepack pnpm install
corepack pnpm dev
```

### Verification Commands

```bash
corepack pnpm lint
corepack pnpm format:check
corepack pnpm build
corepack pnpm test
```

## Project Documentation

- [`PRODUCT.md`](./PRODUCT.md) — Product scope, security boundaries, and feature roadmap
- [`DESIGN.md`](./DESIGN.md) — Visual design system, light/dark tokens, typography, and UI craft rules
- [`AGENTS.md`](./AGENTS.md) — Engineering conventions, directory rules, and OpenSpec workflow
- [`openspec/`](./openspec) — Feature specifications and active change proposals

## Shout-out & References

Big thanks to the open-source projects that inspired and helped shape Kepo:

- [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin) (MIT) — base React + Vite + shadcn/ui dashboard template & light/dark theme setup
- [keepass-web/source-application](https://github.com/keepass-web/source-application) (MIT) — architectural inspiration for Google Drive `drive.file` sync, conflict handling, and browser KeePass UX
- [keeweb/kdbxweb](https://github.com/keeweb/kdbxweb) (MIT) — browser KDBX 3/4 library
- [dmno-dev/varlock](https://github.com/dmno-dev/varlock) (`@varlock/keepass-plugin`, MIT) & [gesellix/keepass-node](https://github.com/gesellix/keepass-node) (Apache-2.0) — KeePass ecosystem references

## License

MIT — see [`LICENSE`](./LICENSE).
