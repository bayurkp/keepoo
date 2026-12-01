# Kepo (`keepoo`)

> Static, client-side KeePass (`.kdbx`) web vault built with React, TypeScript, Vite, and shadcn/ui — designed to open databases directly from cloud storage (starting with Google Drive), compare & back up across drives, and support encrypted short-lived unlock caching.

## Vision & Core Capabilities

- **100% Client-Side Static SPA**: Deployable on GitHub Pages, Cloudflare Pages, or Netlify with zero backend server. All `.kdbx` decryption and encryption happens strictly in your browser.
- **Cloud Storage First (Google Drive → OneDrive / Local)**:
  - Open and save `.kdbx` files directly from Google Drive (`drive.file` + Google Picker).
  - **Cross-Drive Backup & Diff**: Connect a secondary Drive / backup target and compare metadata (`size`, `modifiedTime`, `sha256Checksum`, `headRevisionId`) before backing up or merging.
- **Encrypted "Remember Me" Cache (1 day / 1 week)**:
  - Optional time-bounded master-key/credential cache stored encrypted in `IndexedDB` (AES-256-GCM + WebCrypto / Quick PIN or Passkey unlock options) with explicit one-click revocation.
- **Light & Dark Mode**: Built-in `light`, `dark`, and `system` theme switching inherited from `shadcn-admin`.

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
- [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) — Full licenses and upstream attributions

## References & Acknowledgments

Kepo builds upon and draws inspiration from the following open-source projects (full license texts in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)):

| Project                                                                                 | Author / Org       | License    | How Kepo Uses / References It                                                                            |
| --------------------------------------------------------------------------------------- | ------------------ | ---------- | -------------------------------------------------------------------------------------------------------- |
| [shadcn-admin](https://github.com/satnaing/shadcn-admin)                                | Sat Naing          | MIT        | Base dashboard UI template, layout shell, and light/dark theme system                                    |
| [KeePass Web (`source-application`)](https://github.com/keepass-web/source-application) | Bishop Bettini     | MIT        | Reference for browser KDBX 3.1/4.x crypto, KeePass merge rules, TOTP, and Google Drive `drive.file` sync |
| [kdbxweb](https://github.com/keeweb/kdbxweb)                                            | KeeWeb             | MIT        | Reference KDBX 3/4 JavaScript/TypeScript library                                                         |
| [@varlock/keepass-plugin](https://github.com/dmno-dev/varlock)                          | dmno-dev (Varlock) | MIT        | Ecosystem reference for KeePass secret workflows                                                         |
| [keepass-node](https://github.com/gesellix/keepass-node)                                | gesellix           | Apache-2.0 | Conceptual inspiration only (no code copied)                                                             |

## License

MIT — see [`LICENSE`](./LICENSE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
