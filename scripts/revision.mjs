// Compare the files used by Vite even in an unpacked checkout without Git.
// Keep the visible Git revision for tracing a release back to source.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

export function sourceRevision() {
  const hash = createHash('sha256')
  function include(file) {
    const contents = readFileSync(file)
    hash.update(file + '\0' + contents.length + '\0').update(contents)
  }
  for (const file of ['index.html', 'package-lock.json', 'vite.config.js', 'scripts/revision.mjs'])
    include(file)
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    )) {
      const path = dir + '/' + entry.name
      if (entry.isDirectory()) visit(path)
      else if (entry.isFile()) include(path)
    }
  }
  for (const dir of ['client', 'shared', 'public']) visit(dir)
  const stamp = hash.digest('hex')
  let id = stamp.slice(0, 8)
  try {
    const sha = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
    if (/^[a-f0-9]{40,64}$/.test(sha)) id = sha.slice(0, 8)
  } catch {
    // Source archives and Docker builds can omit .git and the Git executable.
  }
  return { id, stamp }
}
