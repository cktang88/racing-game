import { estimateLoad } from './load-progress.js'
import './load-meter.css'

// The indicator lives outside #menu and #hud. Swapping panels or hiding
// the instruments for the first submitted frame cannot hide the progress.
export function loadMeter(root) {
  const title = root.querySelector('b')
  const stage = root.querySelector('span')
  const percent = root.querySelector('strong')
  const time = root.querySelector('small')
  const bar = root.querySelector('progress')
  const set = (el, text) => {
    if (el.textContent !== text) el.textContent = text
  }
  let current, estimate, peak
  function close() {
    current = null
    if (!root.hidden) root.hidden = true
  }
  function update(key, name, [label, value], firstFrameSeconds) {
    if (current !== key) {
      current = key
      peak = 0
      estimate = estimateLoad()
      set(title, name)
      root.hidden = false
    }
    set(stage, label)
    if (value > peak) {
      peak = Math.min(99, value)
      set(percent, peak + '%')
      bar.value = peak
    }
    set(time, estimate(performance.now(), peak, firstFrameSeconds))
  }
  return { close, update }
}
