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
    presented = false,
    fresh = false,
    stale = true,
    mode,
    selected,
    status = null,
    elapsed = 0,
    interval = 0,
    key = 0,
    prepared = false,
    stopped = false
  const photos = new Map()
  function invalidate() {
    sequence++
    fresh = presented = false
    status = null
    elapsed = interval = 0
    stale = true
  }
  function stop(reason) {
    if (stopped) return
    stopped = true
    worker.terminate()
    for (const send of photos.values()) send(null)
    photos.clear()
    fail(reason)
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
    if (data.sequence !== sequence) return
    if (data.labels) display.place(data.labels)
    if (data.drawn === true) fresh = presented = true
    stale = data.stale
    if (data.status) status = data.status
  }
  display.onResize(size => {
    stale = true
    worker.postMessage({ op: 'resize', size })
  })
  const call = (name, args = []) => worker.postMessage({ op: 'call', name, args })
  const picture = op =>
    new Promise(resolve => {
      if (stopped) return resolve(null)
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
      return stale
    },
    portrait: () => picture('portrait'),
    photograph: () => picture('photograph'),
    loadingStatus(page) {
      const target = page === 'garage' || page === 'race' ? page : 'preview'
      if (target === mode && status) return status
      return page === 'garage' ? ['Opening garage', 4] : ['Preparing circuit', 2]
    },
    drawComplete: () => presented && !busy,
    render(dt, race, me, editing = false, frameTime = dt) {
      const next = race ? 'race' : editing ? 'garage' : 'preview'
      if (next !== mode) {
        invalidate()
        mode = next
      }
      const grid = race?.time === 0 && race.gridTicks == null
      // Consumption of an acknowledged grid is separate from requesting
      // the next warm frame. Do not enqueue one more frame on ready.
      if (grid && fresh) {
        fresh = false
        return true
      }
      elapsed = Math.min(0.1, elapsed + dt)
      interval = Math.min(0.1, interval + frameTime)
      if (!busy && !stopped) {
        const ages = race && me ? encounters(trackFor(race.track), me, sceneTime(race, 0, 0)) : null
        const args = [elapsed, race, me, editing, interval]
        worker.postMessage({
          op: 'frame',
          sequence,
          mode,
          args,
          showNames: display.showNames,
          first: !presented || grid,
          ages,
          faro: ages?.faro
        })
        elapsed = interval = 0
        busy = true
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
