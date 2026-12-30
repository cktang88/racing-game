import { advanceBuild } from './build-steps.js'

export const sampleBlock = 8192

// Decoding runs in the browser's audio service. Filtering the decoded
// samples still runs on the page. Pause between blocks on busy CPUs and
// only let voices acquire the final buffer after every channel is ready.
export async function finishSamples(steps) {
  let result
  function* process() {
    result = yield* steps
  }
  const work = process()
  while (!advanceBuild(work)) {
    if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
    else if (typeof window !== 'undefined') await new Promise(resolve => setTimeout(resolve, 0))
  }
  return result
}
