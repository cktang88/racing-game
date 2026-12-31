import { defineConfig } from 'vite'

import { sourceRevision } from './scripts/revision.mjs'
import { TRACKS } from './shared/track.js'
import { circuitSketch } from './client/circuit-sketch.js'

const revision = sourceRevision()
// Generate the menu directly from the simulation. No second set of
// hand-maintained distances, route assets, or network requests at startup.
const byCircuit = read => JSON.stringify(Object.fromEntries(Object.values(TRACKS).map(t => [t.id, read(t)])))
export default defineConfig({
  worker: { format: 'es' },
  define: {
    __EMBEDDED__: 'false',
    __BUILD_ID__: JSON.stringify(revision.id),
    __CIRCUIT_LENGTHS__: byCircuit(t => t.length),
    __CIRCUIT_SKETCHES__: byCircuit(circuitSketch)
  },
  plugins: [
    {
      name: 'turbolido-build',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // Fetch Vite's hashed sheets immediately, but only block the deferred
          // game module. The inline splash and startup.js can paint and tick
          // before the stylesheet at the end of the body finishes loading.
          const sheets = []
          const page = html.replace(/<link rel="stylesheet"[^>]*>/g, tag => {
            sheets.push(tag)
            return tag.replace('rel="stylesheet"', 'rel="preload" as="style"')
          })
          return page.replace('</body>', () => sheets.join('\n') + '\n</body>')
        }
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify(revision) })
      }
    }
  ],
  build: {
    // An inlining pass in Vite 8.4.6's default minifier turned the parameter
    // for Copycat into a self-referencing lexical binding in the item loop.
    // Serve the validated simulation chunk directly to the browser.
    minify: 'terser',
    terserOptions: { compress: { inline: false } },
    rolldownOptions: {
      input: { main: 'index.html', benchmark: 'benchmark.html', 'race-engine': 'shared/sim.js' },
      preserveEntrySignatures: 'strict'
    }
  }
})
