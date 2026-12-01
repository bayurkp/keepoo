# Third-Party Notices & References

Kepo (`keepoo`) is built openly on top of permissive open-source software and stands on the shoulders of existing KeePass and UI projects. We do not claim authorship over any upstream code, design template, or cryptographic implementation referenced or derived here.

---

## Upstream Template & Direct Code Origins

### 1. shadcn-admin (`satnaing/shadcn-admin`)
- **Repository**: https://github.com/satnaing/shadcn-admin
- **License**: MIT License
- **Role in Kepo**: Base React + TypeScript + Vite + Tailwind CSS + shadcn/ui + TanStack Router dashboard shell, layout primitives, and light/dark theme system.

```text
MIT License

Copyright (c) 2024 Sat Naing

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## Architectural & Ecosystem References

### 2. KeePass Web (`keepass-web/source-application`, locally studied as `bishop-keepass-web`)
- **Repository**: https://github.com/keepass-web/source-application
- **License**: MIT License (`Copyright (c) 2024-2026 Bishop Bettini`)
- **Role in Kepo**: Key architectural reference for browser-native KDBX 3.1/4.x parsing and KeePass-compatible merge semantics (`Kdbx#mergeIn`), pure-TypeScript Argon2/ChaCha20, Google Identity Services (`drive.file` scope) + Google Picker integration, revision/SHA-256 conflict checks, TOTP handling, and security boundaries.
- If any files from `keepass-web/source-application` are adapted into Kepo, their original copyright header and the MIT notice below are preserved verbatim:

```text
MIT License

Copyright (c) 2024-2026 Bishop Bettini

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### 3. `kdbxweb` (`keeweb/kdbxweb`)
- **Repository**: https://github.com/keeweb/kdbxweb
- **npm**: https://www.npmjs.com/package/kdbxweb
- **License**: MIT License
- **Role in Kepo**: Industry-standard JavaScript/TypeScript KDBX 3/4 library reference for client-side vault parsing and serialization.

### 4. `@varlock/keepass-plugin` (`dmno-dev/varlock`)
- **Repository**: https://github.com/dmno-dev/varlock
- **npm**: https://www.npmjs.com/package/@varlock/keepass-plugin
- **License**: MIT License
- **Role in Kepo**: Reference for KeePass integration ergonomics and secret-workflow conventions (Node.js/CLI ecosystem; studied for design ideas, no code copied).

### 5. `keepass-node` (`gesellix/keepass-node`)
- **Repository**: https://github.com/gesellix/keepass-node
- **License**: Apache License 2.0
- **Role in Kepo**: Studied for conceptual inspiration on KeePass2 web/editor flows; **no code is copied** into this MIT-licensed repository.
