import { raceDisplay } from './race-display.js'
import { trackFor } from '../shared/track.js'
import { sceneTime } from './scene-time.js'

// Keep one drawing request outstanding. A busy GPU drops obsolete pictures,
// never input or simulation updates. Selection and seek invalidate replies
// so an old frame can't release the starting grid or reinstall nameplates.
export function renderBridge(
  worker,
  software,
  encounters,
  fail,
  display = raceDisplay(bounds => worker.postMessage({ op: 'panels', bounds }))
) {
  let sequence = 0,
    busy = false,
    pending,
    renderTick = 0,
    presented = false,
    fresh = false,
    gridReady = false,
    stale = true,
    mode,
    selected,
    status = null,
    rest = 0,
    changed = false,
    elapsed = 0,
    interval = 0,
    key = 0,
    prepared = false,
    stopped = false,
    resolution
  const photos = new Map()
  function wake() {
    rest = 0
    changed = true
    gridReady = false
    pending = null
  }
  function invalidate() {
    wake()
    sequence++
    fresh = presented = false
    renderTick = 0
    status = null
    elapsed = interval = 0
    stale = true
  }
  function stop(reason) {
    if (stopped) return
    stopped = true
    pending = null
    worker.terminate()
    for (const send of photos.values()) send(null)
    photos.clear()
    fail(reason)
  }
  function submit(race, me, editing, first, holdGrid = false) {
    const ages = race && me ? encounters(trackFor(race.track), me, sceneTime(race, 0, 0)) : null
    const args = [elapsed, race, me, editing, interval]
    if (holdGrid) args.push(true)
    worker.postMessage({
      op: 'frame',
      sequence,
      mode,
      args,
      showNames: display.showNames,
      first,
      ages,
      // Structured clone keeps typed array elements but drops named properties.
      faro: ages?.faro,
      scoop: ages?.scoop
    })
    // Only poses handed to the renderer release more simulation ticks.
    renderTick = race?.gridTicks ?? 0
    elapsed = interval = 0
    busy = true
    changed = false
  }
  worker.onerror = () => stop('game')
  worker.onmessageerror = () => stop('game')
  worker.onmessage = ({ data }) => {
    if (data.op === 'lost') return stop('device')
    if (data.op === 'photo') {
      photos.get(data.key)?.(data.value)
      photos.delete(data.key)
      return
    }
    if (data.op === 'loading' && data.sequence === sequence) status = data.status
    if (data.op !== 'frame') return
    busy = false
    resolution = data.resolution
    if (data.sequence !== sequence) return
    // A command can overtake a reply in the opposite direction. Don't
    // let the old camera tell the page to sleep after the next drag.
    if (data.settled && !changed && mode !== 'race') rest = 0.25
    if (data.labels) display.place(data.labels)
    if (data.drawn === true) fresh = presented = true
    // Shader preparation can finish on an already presented stationary
    // grid. A newer command must force an actual redraw instead.
    if (data.gridReady && presented && !changed && !data.stale) gridReady = true
    stale = data.stale
    if (data.status) status = data.status
    // Don't spend an extra refresh idle when a draw narrowly misses vsync.
    // A solo timer or incoming snapshot can advance the race between paints.
    // In that case wait for the page to finish preparing the new pose.
    if (pending) {
      const { race, me, time, tick } = pending
      pending = null
      if (data.drawn && race.time === time && race.gridTicks === tick) {
        try {
          submit(race, me, false, false)
        } catch (error) {
          console.error('Unable to submit a frame', error)
          stop('game')
        }
      }
    }
  }
  display.onResize(size => {
    // The old reply must not clear the redraw request. Paused replays
    // only submit a new pose while stale, including after a rotation.
    // Resize invalidates the picture, but the same map is still loading.
    // Preserve that phase until the replacement frame reports its work.
    const stage = status
    invalidate()
    status = stage
    worker.postMessage({ op: 'resize', size })
  })
  function call(name, args = []) {
    wake()
    worker.postMessage({ op: 'call', name, args })
  }
  const picture = op =>
    new Promise(resolve => {
      if (stopped) return resolve(null)
      wake()
      photos.set(++key, resolve)
      worker.postMessage({ op, key })
    })
  const api = {
    software,
    prepare() {
      if (!prepared) call('prepare')
      prepared = true
    },
    setup(race, id, wait) {
      invalidate()
      selected = race.track
      prepared = true
      display.grid(race.cars)
      call('setup', [race, id, wait])
    },
    get stale() {
      return stale || changed
    },
    get resolution() {
      return resolution
    },
    get renderTick() {
      return renderTick
    },
    portrait: () => picture('portrait'),
    photograph: () => picture('photograph'),
    loadingStatus(page) {
      const target = page === 'garage' || page === 'race' ? page : 'preview'
      if (target === mode && status) return status
      return page === 'garage' ? ['Opening garage', 4] : ['Preparing circuit', 2]
    },
    drawComplete: () => presented && !busy,
    render(dt, race, me, editing = false, frameTime = dt, holdGrid = false) {
      const next = race ? 'race' : editing ? 'garage' : 'preview'
      if (next !== mode) {
        invalidate()
        mode = next
      }
      const grid = race?.time === 0 && race.gridTicks == null
      // Consumption of an acknowledged grid is separate from requesting
      // the next warm frame. Do not enqueue one more frame on ready.
      if (grid && (fresh || gridReady)) {
        fresh = gridReady = false
        return true
      }
      elapsed = Math.min(0.1, elapsed + dt)
      interval = Math.min(0.1, interval + frameTime)
      // Keep checking for late texture or reflection changes at 4 Hz
      // while a finished still is on screen. Input wakes the next frame.
      if (rest > 0) rest = Math.max(0, rest - dt)
      if (!stopped && !rest) {
        if (!busy) {
          const reuse = holdGrid && software && grid && presented && !changed && !stale && !race.replay
          submit(race, me, editing, !presented || grid, reuse)
        }
        // Keep only the latest live request, without cloning the race on
        // every paint. Grid warmup, replay and paused draws remain explicit.
        else if (presented && race?.gridTicks != null && !race.replay && dt > 0)
          pending = { race, me, time: race.time, tick: race.gridTicks }
        else pending = null
      }
      if (grid || !presented) return false
      if (fresh) {
        fresh = false
        return true
      }
    }
  }
  for (const name of [
    'select',
    'customize',
    'rewind',
    'configure',
    'rotate',
    'zoom',
    'inspect',
    'fullView',
    'shake',
    'impact',
    'event'
  ]) {
    api[name] = (...args) => {
      // The solo card borrows the already developed home image. Asking
      // for the same track must not restart a full GPU pass or its meter.
      if (name === 'select') {
        if (args[0] === selected) return
        selected = args[0]
      }
      if (name === 'customize') selected = args[0].track
      if (name === 'select' || name === 'customize' || name === 'rewind') invalidate()
      call(name, args)
    }
  }
  return api
}
