import { defineConfig } from 'vite'

export default defineConfig({
  define: { __EMBEDDED__: 'false' },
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
