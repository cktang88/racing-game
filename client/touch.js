import './touch.css'
import { steeringStick } from './steering-stick.js'

// Tread patterns and silhouettes stay legible with a thumb over the caption.
const faces = {
  gas: '<svg viewBox="0 0 36 74"><g transform="skewX(-5) translate(7 0)"><rect x="0" y="9" width="6" height="62" rx="3"/><rect x="10" y="3" width="6" height="68" rx="3"/><rect x="20" y="1" width="6" height="70" rx="3"/></g></svg>',
  brake:
    '<svg viewBox="0 0 44 26"><rect x="1" y="2" width="42" height="5" rx="2"/><rect x="1" y="11" width="42" height="5" rx="2"/><rect x="4" y="20" width="36" height="5" rx="2"/></svg>',
  drift:
    '<svg viewBox="0 0 46 30"><path fill-rule="evenodd" d="m9 11 4-7 22-3 6 4 2 7-4 1-1-2-21 4v2l-5 1zm6-2 20-3-2-2-16 2zm2 9c13 6-13 5-9 12-13-6 15-9 6-11zm18-3c17 7-13 8-9 15-17-7 17-10 5-14z"/></svg>',
  boost:
    '<svg viewBox="0 0 42 30"><path d="m4 11 19-10 18 10-1 6-18-9-19 9zm-2 12 19-10 18 10-1 6-18-9-19 9z"/></svg>',
  use: '<svg viewBox="0 0 32 30"><path fill-rule="evenodd" d="M16 0 30 7v16l-14 7-14-7V7zM6 8l10 5 10-5-10-5zm-1 3v10l9.5 5V16zm22 0-9.5 5v10l9.5-5z"/></svg>'
}

// Physical ids, rather than one global :active state, let two fingers use
// different controls or share one button without lifting each other off it.
export function touchButtons(root, boost, press, steer) {
  const controls = {
    brake: 'Brake',
    drift: 'Drift',
    use: 'Item',
    boost,
    gas: 'Gas'
  }
  const resetStick = steeringStick(root, steer)
  const held = new Map()
  const buttons = {}
  function unlight(button) {
    for (const other of held.values()) if (other.current === button || other.extra === button) return
    button.removeAttribute('data-pressed')
  }
  // Drift and Boost share the thumb with Gas, using a second key in
  // the input map. Brake replaces both. Item still requires a tap.
  function slideGas({ pointerId: id, clientX: x, clientY: y }) {
    const hold = held.get(id)
    if (!hold) return
    const next = root.ownerDocument.elementFromPoint(x, y)?.closest('button')
    if (next !== buttons.gas && next !== buttons.drift && next !== buttons.boost && next !== buttons.brake)
      return
    const pedal = next === buttons.brake ? buttons.brake : buttons.gas
    const extra = next === pedal ? null : next
    if (hold.current === pedal && hold.extra === extra) return
    const r = next.getBoundingClientRect()
    const edge = Math.min(r.width, r.height) * 0.12
    if (x < r.left + edge || x > r.right - edge || y < r.top + edge || y > r.bottom - edge) return
    const previous = hold.extra
    hold.extra = extra
    if (previous) {
      unlight(previous)
      press(previous.className, false, hold)
    }
    if (hold.current !== pedal) {
      const old = hold.current
      hold.current = pedal
      unlight(old)
      press(old.className, false, id)
      pedal.setAttribute('data-pressed', '')
      press(pedal.className, true, id)
    }
    if (extra) {
      extra.setAttribute('data-pressed', '')
      press(extra.className, true, hold)
    }
  }
  function release({ pointerId: id, type }) {
    const hold = held.get(id)
    if (!hold) return
    const { current: button, extra } = hold
    held.delete(id)
    if (extra) {
      unlight(extra)
      press(extra.className, false, hold, type !== 'pointerup')
    }
    unlight(button)
    press(button.className, false, id, type !== 'pointerup')
  }
  for (const [key, label] of Object.entries(controls)) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = key
    b.innerHTML = faces[key] + '<span></span>'
    b.firstChild.setAttribute('aria-hidden', 'true')
    b.lastChild.textContent = label
    if (key === 'boost') b.toggleAttribute('data-paired', label.includes('+'))
    buttons[key] = b
    if (key === 'gas') b.onpointermove = slideGas
    b.onpointerdown = e => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      held.set(e.pointerId, { owner: b, current: b, extra: null })
      b.setAttribute('data-pressed', '')
      press(key, true, e.pointerId)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = release
    root.append(b)
  }
  // The input owner clears its key map and sends a single neutral state
  // on blur or pause. Drop the visual state and ignore late pointerup.
  return () => {
    resetStick()
    for (const [id, { owner, current, extra }] of held) {
      current.removeAttribute('data-pressed')
      extra?.removeAttribute('data-pressed')
      if (owner.hasPointerCapture(id)) owner.releasePointerCapture(id)
    }
    held.clear()
  }
}
