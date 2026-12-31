// Keep this entry free of static imports. The bundler moves shared code into
// whichever chunk loads first, and the WebGPU chunk would then import it from
// here. Safari answers that by running the whole worker a second time, with
// a fresh and empty state (WebKit bug 324459).
const early = []
self.onmessage = event => early.push(event)
import('./render-core.js').then(
  ({ receive }) => {
    self.onmessage = receive
    for (const event of early) receive(event)
  },
  error => postMessage({ op: 'failed', error: error.message })
)
