import { execFileSync, spawn } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../../', import.meta.url))
const preview = join(root, '.kody', 'e2e')
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
manifest.kody.app.entry = './tests/fixtures/kody-entry.ts'
manifest.kody.app.client.entry = './tests/fixtures/kody-client.ts'

await rm(preview, { recursive: true, force: true })
await mkdir(preview, { recursive: true })
await Promise.all([
  ...['src', 'public', 'tests/fixtures', 'tsconfig.json', 'package-lock.json', 'README.md', 'AGENTS.md'].map(
    (path) => cp(join(root, path), join(preview, path), { recursive: true }),
  ),
  writeFile(join(preview, 'package.json'), JSON.stringify(manifest)),
])
execFileSync('git', ['init', '--quiet'], { cwd: preview })

const child = spawn('npx', ['-y', '@kodycodes/cli@latest', 'dev', '--no-live-reload', ...process.argv.slice(2)], {
  cwd: preview,
  stdio: 'inherit',
})
child.on('exit', (code) => { process.exitCode = code ?? 1 })
