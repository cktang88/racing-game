import { rearTracker } from './rear-view.js'
import { blindSides } from './instruments.js'
import './rear-hud.css'

export function rearHUD(hud) {
  const tracker = rearTracker()
  const panel = document.createElement('div')
  panel.className = 'rh-gap'
  panel.hidden = true
  panel.innerHTML =
    '<b></b><strong></strong><i role="img"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3 12 11 22 3V11L12 20 2 11Z"/></svg></i><span></span><em></em>'
  const [type, gap, axis, name, state] = panel.children
  const left = hud.querySelector('[data-part="nearLeft"]')
  const right = hud.querySelector('[data-part="nearRight"]')
  hud.append(panel)
  let previous, lastNear
  function set(el, value) {
    if (el.textContent !== value) el.textContent = value
  }
  function marker(el, near, close) {
    el.hidden = !(near || close)
    if (!el.hidden) el.classList.toggle('rh-near', !!near)
  }
  function update(race, me, track) {
    const near = blindSides(race.cars, me, track)
    const view = tracker.update(race, me, track)
    if (near !== lastNear || view?.sides !== previous?.sides) {
      marker(left, near & 1, view?.sides & 1)
      marker(right, near & 2, view?.sides & 2)
      lastNear = near
    }
    if (view === previous) return
    if (!view) {
      previous = null
      panel.hidden = true
      return
    }
    if (panel.hidden) panel.hidden = false
    if (previous?.driver.id !== view.driver.id) {
      set(name, view.driver.name)
      panel.style.setProperty('--paint', view.driver.color)
    }
    panel.classList.toggle('rh-closing', view.urgent)
    set(type, view.kind)
    axis.classList.toggle('rh-ahead', view.kind === 'Ahead')
    if (axis.dataset.side !== String(view.side) || previous?.kind !== view.kind) {
      axis.dataset.side = String(view.side)
      const from = view.kind === 'Ahead' ? 'Ahead' : 'Behind'
      axis.setAttribute('aria-label', view.side ? (view.side < 0 ? 'Left' : 'Right') : from)
    }
    set(gap, view.gap ? view.gap + ' m' : '<1 m')
    set(state, view.reason)
    previous = view
  }
  function reset() {
    previous = null
    lastNear = undefined
    tracker.reset()
    panel.hidden = left.hidden = right.hidden = true
  }
  return { update, reset }
}
