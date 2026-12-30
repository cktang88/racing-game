import { defineConfig } from 'vite'

import { sourceRevision } from './scripts/revision.mjs'

const revision = sourceRevision()
export default defineConfig({
  worker: { format: 'es' },
  define: { __EMBEDDED__: 'false', __BUILD_ID__: JSON.stringify(revision.id) },
  plugins: [
    {
      name: 'turbolido-build',
      apply: 'build',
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
      input: { main: 'index.html', 'race-engine': 'shared/sim.js' },
      preserveEntrySignatures: 'strict'
    }
  }
})
