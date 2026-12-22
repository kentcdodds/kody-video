# Environment & dependencies

## Node version

This project requires Node `>=24.3.0` (the pinned `remix@3.0.0` engine).

In the Cursor Cloud VM, Node 24 is installed via `nvm` and made the default.
The VM also ships a system Node 22 at `/exec-daemon/node` that would otherwise
win on `PATH`, so `~/.bashrc` prepends the nvm Node 24 `bin` to `PATH`. New
shells get Node 24 automatically; if you spawn a non-login shell and see Node
22, select the nvm-managed Node 24 (no hard-coded patch version):

```bash
nvm use 24
# or, if nvm isn't loaded in this shell:
export PATH="$(dirname "$(nvm which 24)"):$PATH"
```

## Install caveats

Install dependencies with `npm install` (npm is the package manager — there is
a `package-lock.json`).

Use `npm ci` for the test and typecheck dependencies. `npm run dev` invokes the
latest Kody CLI; it supplies the local Kody runtime and app bundle.
