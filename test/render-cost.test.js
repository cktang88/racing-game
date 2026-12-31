import assert from 'node:assert/strict'
import test from 'node:test'
import { frameBudget } from '../client/frame-budget.js'
import { renderCost } from '../client/render-cost.js'

// Play frames of a given spacing on a GPU that needs `gpu` ms for each.
async function play(kind, interval, gpu, frames = 400) {
  let time = 0
  const jobs = []
  const device = { queue: { onSubmittedWorkDone: () => new Promise(resolve => jobs.push([time + gpu, resolve])) } }
  const timers = []
  const gl = {
    TIMEOUT_EXPIRED: 1,
    fenceSync: () => ({ at: time + gpu }),
    flush() {},
    deleteSync() {},
    clientWaitSync: fence => (time >= fence.at ? 2 : 1)
  }
  const cost = renderCost(kind === 'webgpu' ? { device } : { gl }, () => time, (run, ms) => timers.push([time + ms, run]))
  const budget = frameBudget(false)
  budget.reset('auto')
  for (let i = 0; i < frames; i++) {
    budget.frame(cost.share(interval / 1000), true)
    cost.begin()
    cost.end()
    const end = time + interval
    while (time < end) {
      time++
      for (const list of [jobs, timers])
        for (const entry of list.splice(0)) entry[0] <= time ? entry[1]() : list.push(entry)
      await null
    }
  }
  return budget.ratio({ width: 1920, height: 1080, ratio: 1 }, true)
}

for (const kind of ['webgpu', 'webgl']) {
  test(kind + ' keeps full graphics when slow frames come from the network, the page or a 30 fps power cap', async () => {
    for (const interval of [33, 50, 90]) assert.equal(await play(kind, interval, 8), 1)
  })
  test(kind + ' still lowers graphics when drawing is what takes the time', async () => {
    for (const ms of [33, 50, 90]) assert.ok((await play(kind, ms, ms - 2)) < 0.7)
    // Falling further behind than one frame counts too.
    assert.ok((await play(kind, 40, 100)) < 0.7)
  })
}
