// Only a source checkout uses this prestart step. The standalone server
// and the final Docker stage already ship a matched client and simulation.
import { existsSync, readFileSync } from 'node:fs'
import { sourceRevision } from './revision.mjs'

const current = sourceRevision()
const fresh =
  existsSync('dist/index.html') &&
  existsSync('dist/build.json') &&
  readFileSync('dist/build.json', 'utf8') === JSON.stringify(current)

if (!fresh) {
  console.log('Building the client for this checkout…')
  const { build } = await import('vite')
  await build()
}
console.log('Turbolido build ' + current.id)
